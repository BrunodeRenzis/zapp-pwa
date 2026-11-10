<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { LIMITS } from '@/shared/utils/validation'
import { ref, computed, onMounted, watch } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { useRouter, useRoute } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { Profile, ServiceCategory } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import ProfessionalListCard from '@/modules/profiles/components/ProfessionalListCard.vue'
import FavoritesPanel from '@/modules/favorites/components/FavoritesPanel.vue'
import CategoryIcon from '@/shared/components/CategoryIcon.vue'
import AppToggleChip from '@/shared/components/AppToggleChip.vue'
import { usableServices } from '@/modules/profiles/utils/planCategories'

interface ProRow extends Profile {
  services?: { created_at?: string | null; category?: { id: string; name: string } }[]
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

// "Más cercanos" se prende y apaga como los demás filtros (cambia el orden)
const sortByDistance = computed({
  get: () => sortBy.value === 'cercania',
  set: (on: boolean) => { sortBy.value = on ? 'cercania' : 'relevancia' }
})

const rubroLabel = computed(() =>
  categories.value.find(c => c.id === rubroFilter.value)?.name ?? 'Rubros'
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
            created_at,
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
      // Sin Premium aparece solo en su rubro principal
      services: usableServices(p.services, p.is_premium),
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
    console.error('No se pudieron cargar los profesionales:', error)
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
    <h1 class="sr-only">Buscar profesionales</h1>
    <!-- Pestañas -->
    <div role="tablist" aria-label="Profesionales" class="grid grid-cols-2 gap-1 bg-white border border-azul-medio/15 rounded-full p-1 mb-4">
      <button
        id="tab-buscar"
        role="tab"
        type="button"
        :aria-selected="tab === 'buscar'"
        aria-controls="panel-profesionales"
        class="rounded-button py-2 text-sm font-semibold transition-colors"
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
        class="inline-flex items-center justify-center gap-1.5 rounded-button py-2 text-sm font-semibold transition-colors"
        :class="tab === 'favoritos' ? 'bg-azul-acero text-white' : 'text-dark'"
        @click="selectTab('favoritos')"
      >
        <AppIcon name="heart" :size="14" />
        Favoritos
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
        aria-label="Buscar oficio o profesional"
        :maxlength="LIMITS.search"
        class="w-full rounded-full border border-azul-medio/20 bg-white pl-10 pr-4 py-2.5 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero"
      />
    </div>

    <!-- Filtros -->
    <!-- Una sola fila; el botón de rubro tiene ancho fijo para que, al elegir
         uno, los demás botones no se muevan -->
    <div class="flex items-center gap-2 mb-5">
      <div ref="rubrosRef" class="relative shrink-0">
        <button
          type="button"
          class="w-[152px] flex items-center gap-1.5 rounded-button border px-3 py-1.5 text-[13px] font-semibold transition-colors"
          :class="rubroFilter ? 'bg-azul-acero border-azul-acero text-white' : 'bg-white border-azul-medio/25 text-dark'"
          :aria-expanded="showRubros"
          @click="showRubros = !showRubros"
        >
          <CategoryIcon :name="rubroFilter ? rubroLabel : 'todos'" :size="15" />
          <span class="flex-1 min-w-0 truncate text-left">{{ rubroLabel }}</span>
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
            class="w-full flex items-center gap-2 text-left px-3 py-2 text-sm rounded-lg transition-colors"
            :class="!rubroFilter ? 'bg-terracota/10 text-terracota font-semibold' : 'text-dark hover:bg-crema'"
            @click="selectRubro('')"
          >
            <CategoryIcon name="todos" :size="16" />
            Todos los rubros
          </button>

          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            class="w-full flex items-center gap-2 text-left px-3 py-2 text-sm rounded-lg transition-colors"
            :class="rubroFilter === cat.id ? 'bg-terracota/10 text-terracota font-semibold' : 'text-dark hover:bg-crema'"
            @click="selectRubro(cat.id)"
          >
            <CategoryIcon :name="cat.name" :size="16" />
            {{ cat.name }}
          </button>
        </div>
      </div>

      <AppToggleChip v-model="onlyTopRated" label="4+">
        <AppIcon name="star" :size="13" filled class="text-amarillo" />4+<span class="sr-only"> estrellas o más</span>
      </AppToggleChip>

      <AppToggleChip v-if="hasLocation" v-model="sortByDistance" label="Más cercanos" />
    </div>

    <!-- Cargando -->
    <AppSpinner v-if="loading" class="py-16" />

    <!-- Sin resultados -->
    <AppEmptyState v-else-if="!filtered.length" icon="search" title="No encontramos profesionales con esos filtros" />

    <!-- Lista de profesionales verificados (misma tarjeta que Favoritos) -->
    <div v-else class="flex flex-col gap-3">
      <ProfessionalListCard
        v-for="p in filtered"
        heading-tag="h2"
        :key="p.id"
        :professional="p"
        :distance-km="p._distance"
      />
    </div>
    </template>
    </div>
  </div>
</template>