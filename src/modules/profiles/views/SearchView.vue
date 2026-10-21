<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { useRouter, useRoute } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { Profile, ServiceCategory } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import ProfessionalListCard from '@/modules/profiles/components/ProfessionalListCard.vue'
import FavoritesPanel from '@/modules/favorites/components/FavoritesPanel.vue'

interface ProRow extends Profile {
  services?: { category?: { id: string; name: string } }[]
  _distance?: number | null
}

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

// Pestañas Buscar / Favoritos, sincronizadas con ?tab=favoritos para poder
// abrir Favoritos directo (desde el perfil) y que "atrás" vuelva a la pestaña.
type Tab = 'buscar' | 'favoritos'
const tabFromRoute = (): Tab => route.query.tab === 'favoritos' ? 'favoritos' : 'buscar'
const tab = ref<Tab>(tabFromRoute())
watch(() => route.query.tab, () => { tab.value = tabFromRoute() })
function selectTab(next: Tab) {
  if (tab.value === next) return
  router.replace({ query: next === 'favoritos' ? { tab: 'favoritos' } : {} })
}

const pros = ref<ProRow[]>([])
const categories = ref<ServiceCategory[]>([])
const loading = ref(true)

const search = ref('')
const rubroFilter = ref<string>('')
const onlyTopRated = ref(false)

const showRubros = ref(false)
const rubrosRef = ref<HTMLElement | null>(null)

onClickOutside(rubrosRef, () => {
  showRubros.value = false
})

const rubroLabel = computed(() =>
  categories.value.find(c => c.id === rubroFilter.value)?.name ?? 'Todos los rubros'
)

function selectRubro(id: string) {
  rubroFilter.value = id
  showRubros.value = false
}

const sortBy = ref<'relevancia' | 'cercania'>('relevancia')

const hasLocation = computed(() =>
  auth.profile?.latitude != null &&
  auth.profile?.longitude != null
)

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

onMounted(async () => {
  try {
    const [prosRes, catsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select(`
          *,
          services:professional_services(
            category:service_categories(id, name)
          )
        `)
        .eq('role', 'professional')
        .eq('is_active', true)
        .eq('is_blocked', false)
        .eq('is_verified', true),

      supabase
        .from('service_categories')
        .select('*')
        .eq('is_active', true)
        .order('name')
    ])

    if (prosRes.error) {
      throw prosRes.error
    }

    if (catsRes.error) {
      throw catsRes.error
    }

    const cLat = auth.profile?.latitude
    const cLng = auth.profile?.longitude

    pros.value = ((prosRes.data ?? []) as ProRow[]).map(p => ({
      ...p,
      _distance:
        cLat != null &&
        cLng != null &&
        p.latitude != null &&
        p.longitude != null
          ? haversineKm(
              cLat,
              cLng,
              p.latitude,
              p.longitude
            )
          : null
    }))

    categories.value = (catsRes.data as ServiceCategory[]) ?? []
  } catch (error) {
    console.error('Error al cargar profesionales:', error)
    pros.value = []
    categories.value = []
  } finally {
    loading.value = false
  }
})

function rubrosOf(p: ProRow): string[] {
  return (p.services ?? [])
    .map(s => s.category?.name)
    .filter(Boolean) as string[]
}

const filtered = computed(() => {
  let list = pros.value.slice()

  if (search.value.trim()) {
    const q = search.value.trim().toLowerCase()

    list = list.filter(p =>
      p.full_name?.toLowerCase().includes(q) ||
      p.professional_title?.toLowerCase().includes(q) ||
      rubrosOf(p).some(r => r.toLowerCase().includes(q))
    )
  }

  if (rubroFilter.value) {
    list = list.filter(p =>
      (p.services ?? []).some(
        s => s.category?.id === rubroFilter.value
      )
    )
  }

  if (onlyTopRated.value) {
    list = list.filter(p => (p.rating_avg ?? 0) >= 4)
  }

  list.sort((a, b) => {
    if (sortBy.value === 'cercania') {
      const da = a._distance ?? Infinity
      const db = b._distance ?? Infinity

      if (da !== db) {
        return da - db
      }
    }

    // Relevancia: premium primero y luego valoración.
    const pa = a.is_premium ? 1 : 0
    const pb = b.is_premium ? 1 : 0

    if (pb !== pa) {
      return pb - pa
    }

    return (b.rating_avg ?? 0) - (a.rating_avg ?? 0)
  })

  return list
})
</script>

<template>
  <div class="px-4 py-4">
    <!-- Pestañas -->
    <div role="tablist" aria-label="Profesionales" class="grid grid-cols-2 gap-1 bg-white border border-azul-medio/15 rounded-full p-1 mb-4">
      <button
        id="tab-buscar"
        role="tab"
        type="button"
        :aria-selected="tab === 'buscar'"
        aria-controls="panel-profesionales"
        class="rounded-full py-2 text-sm font-semibold transition-colors"
        :class="tab === 'buscar' ? 'bg-azul-acero text-white' : 'text-dark'"
        @click="selectTab('buscar')"
      >
        Buscar
      </button>
      <button
        id="tab-favoritos"
        role="tab"
        type="button"
        :aria-selected="tab === 'favoritos'"
        aria-controls="panel-profesionales"
        class="rounded-full py-2 text-sm font-semibold transition-colors"
        :class="tab === 'favoritos' ? 'bg-azul-acero text-white' : 'text-dark'"
        @click="selectTab('favoritos')"
      >
        ♥ Favoritos
      </button>
    </div>

    <div id="panel-profesionales" role="tabpanel" :aria-labelledby="tab === 'favoritos' ? 'tab-favoritos' : 'tab-buscar'">
    <FavoritesPanel v-if="tab === 'favoritos'" />

    <template v-else>
    <!-- Buscador -->
    <div class="relative mb-3">
      <svg
        class="absolute left-3 top-1/2 -translate-y-1/2 text-azul-medio/50"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="M21 21l-4.35-4.35" />
      </svg>

      <input
        v-model="search"
        type="text"
        placeholder="Buscar oficio o profesional..."
        class="w-full rounded-full border border-azul-medio/20 bg-white pl-10 pr-4 py-2.5 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero"
      />
    </div>

    <!-- Filtros -->
    <div class="flex flex-wrap items-center gap-2 mb-5 scrollbar-hide pb-1">
      <div ref="rubrosRef" class="relative shrink-0">
        <button
          type="button"
          class="flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors"
          :class="
            rubroFilter
              ? 'bg-terracota border-terracota text-white'
              : 'bg-white border-azul-medio/20 text-dark'
          "
          @click="showRubros = !showRubros"
        >
          {{ rubroLabel }}

          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="transition-transform"
            :class="showRubros ? 'rotate-180' : ''"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        <div
          v-if="showRubros"
          class="absolute left-0 top-11 z-20 w-48 bg-white rounded-xl border border-azul-medio/15 shadow-lg p-1.5 max-h-72 overflow-y-auto"
        >
          <button
            type="button"
            class="w-full text-left px-3 py-2 text-sm rounded-lg transition-colors"
            :class="
              !rubroFilter
                ? 'bg-terracota/10 text-terracota font-semibold'
                : 'text-dark hover:bg-crema'
            "
            @click="selectRubro('')"
          >
            Todos los rubros
          </button>

          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            class="w-full text-left px-3 py-2 text-sm rounded-lg transition-colors"
            :class="
              rubroFilter === cat.id  
                ? 'bg-terracota/10 text-terracota font-semibold'
                : 'text-dark hover:bg-crema'
            "
            @click="selectRubro(cat.id)"
          >
            {{ cat.name }}
          </button>
        </div>
      </div>

      <button
        type="button"
        class="shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors"
        :class="
          onlyTopRated
            ? 'bg-azul-acero border-azul-acero text-white'
            : 'bg-white border-azul-medio/20 text-dark'
        "
        @click="onlyTopRated = !onlyTopRated"
      >
        ★ 4+
      </button>

      <button
        v-if="hasLocation"
        type="button"
        class="shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors"
        :class="
          sortBy === 'cercania'
            ? 'bg-azul-acero border-azul-acero text-white'
            : 'bg-white border-azul-medio/20 text-dark'
        "
        @click="
          sortBy = sortBy === 'cercania'
            ? 'relevancia'
            : 'cercania'
        "
      >
        Más cercanos
      </button>
    </div>

    <!-- Cargando -->
    <AppSpinner v-if="loading" class="py-16" />

    <!-- Sin resultados -->
    <div
      v-else-if="!filtered.length"
      class="text-center py-16 text-azul-medio text-sm"
    >
      No encontramos profesionales con esos filtros.
    </div>

    <!-- Lista de profesionales verificados -->
    <div v-else class="flex flex-col gap-3">
      <ProfessionalListCard
        v-for="p in filtered"
        :key="p.id"
        type="button"
        class="flex items-center gap-3 bg-white rounded-2xl border border-azul-medio/10 p-3.5 text-left shadow-[0_1px_3px_rgba(30,42,53,0.06)] active:scale-[0.99] transition-all w-full"
        @click="router.push(`/client/professionals/${p.id}`)"
      >
        <!-- Avatar -->
        <div
          class="w-12 h-12 rounded-full bg-azul-medio/10 flex items-center justify-center shrink-0 overflow-hidden"
        >
          <img
            v-if="p.avatar_url"
            :src="p.avatar_url"
            class="w-full h-full object-cover"
            alt=""
          />

          <span
            v-else
            class="text-azul-medio font-bold"
          >
            {{ p.full_name?.charAt(0)?.toUpperCase() }}
          </span>
        </div>

        <div class="flex-1 min-w-0">
          <!-- Nombre, verificación y categoría premium -->
          <div class="flex items-center gap-1.5 min-w-0">
            <p class="font-bold text-dark text-sm leading-tight truncate">
              {{ p.full_name }}
            </p>

            <!-- Icono de profesional verificado -->
            <svg
              v-if="p.is_verified === true"
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="text-azul-acero shrink-0"
              role="img"
              aria-label="Profesional verificado"
            >
              <path
                d="M12 2.5 15 4l3.35-.15.85 3.25 2.3 2.45-1.35 3.1.35 3.35-3.05 1.4L15.5 20l-3.5-.85L8.5 20l-1.95-2.6-3.05-1.4.35-3.35L2.5 9.55l2.3-2.45.85-3.25L9 4l3-1.5Z"
              />
              <path
                d="m8.2 11.8 2.4 2.4 5.2-5.2"
                fill="none"
                stroke="#FFFFFF"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>

            <!-- Distintivo premium -->
            <span
              v-if="p.is_premium"
              class="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amarillo/20 text-amarillo-dark shrink-0"
            >
              ★ PRO
            </span>
          </div>

          <p class="text-xs text-azul-medio truncate">
            {{
              p.professional_title ||
              rubrosOf(p).join(' · ') ||
              'Profesional'
            }}
          </p>

          <div class="flex items-center gap-1.5 text-xs mt-0.5">
            <span class="text-amarillo">★</span>

            <span class="font-medium text-dark">
              {{ Number(p.rating_avg ?? 0).toFixed(1) }}
            </span>

            <span class="text-azul-medio/60">
              ({{ p.rating_count ?? 0 }})
            </span>

            <template v-if="p._distance != null">
              <span class="text-azul-medio/40">·</span>

              <span class="text-azul-medio">
                a {{ p._distance < 1 ? '<1' : p._distance.toFixed(1) }} km
              </span>
            </template>
          </div>
        </div>

        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="text-azul-medio/40 shrink-0"
          aria-hidden="true"
        >
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>
    </div>
  </div>
</template>