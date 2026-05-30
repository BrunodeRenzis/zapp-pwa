<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useProfiles } from '@/modules/profiles/composables/useProfiles'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import type { ServiceCategory, PortfolioItem } from '@/types/database'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const auth = useAuthStore()
const { updateProfile } = useProfiles()
const { logout } = useAuth()
const { gate } = usePremiumGate()
const router = useRouter()

const loading = ref(false)
const loadingCats = ref(true)
const loadingPortfolio = ref(true)
const allCategories = ref<ServiceCategory[]>([])
const myCategories = ref<string[]>([])
const portfolioItems = ref<PortfolioItem[]>([])

const form = ref({
  full_name: auth.profile?.full_name ?? '',
  phone: auth.profile?.phone ?? '',
  city: auth.profile?.city ?? '',
  province: auth.profile?.province ?? '',
  address: auth.profile?.address ?? '',
  professional_title: auth.profile?.professional_title ?? '',
  description: auth.profile?.description ?? ''
})

watch(() => auth.profile, (p) => {
  if (p) {
    form.value = {
      full_name: p.full_name ?? '',
      phone: p.phone ?? '',
      city: p.city ?? '',
      province: p.province ?? '',
      address: p.address ?? '',
      professional_title: p.professional_title ?? '',
      description: p.description ?? ''
    }
  }
})

onMounted(async () => {
  const [{ data: cats }, { data: myServs }, { data: portfolio }] = await Promise.all([
    supabase.from('service_categories').select('*').eq('is_active', true).order('name'),
    supabase.from('professional_services').select('category_id').eq('professional_id', auth.user!.id),
    supabase
      .from('portfolio_items')
      .select(`
        *,
        job:jobs(
          id, title,
          category:service_categories(name),
          client:profiles!jobs_client_id_fkey(full_name)
        )
      `)
      .eq('professional_id', auth.user!.id)
      .order('created_at', { ascending: false })
  ])

  allCategories.value = cats ?? []
  myCategories.value = (myServs ?? []).map(s => s.category_id)
  portfolioItems.value = (portfolio as PortfolioItem[]) ?? []
  loadingCats.value = false
  loadingPortfolio.value = false
})

async function toggleCategory(catId: string) {
  if (!auth.user?.id) return
  if (myCategories.value.includes(catId)) {
    await supabase.from('professional_services')
      .delete().eq('professional_id', auth.user.id).eq('category_id', catId)
    myCategories.value = myCategories.value.filter(c => c !== catId)
  } else {
    const maxCats = auth.planLimits.max_professional_categories
    if (myCategories.value.length >= maxCats) {
      gate(`Con el plan gratuito podés ofrecer solo ${maxCats} categoría de servicio. Con Premium desbloqueás hasta 10 rubros simultáneos.`)
      return
    }
    await supabase.from('professional_services')
      .insert({ professional_id: auth.user.id, category_id: catId })
    myCategories.value = [...myCategories.value, catId]
  }
}

async function save() {
  loading.value = true
  try {
    await updateProfile({
      full_name: form.value.full_name,
      phone: form.value.phone || null,
      city: form.value.city || null,
      province: form.value.province || null,
      address: form.value.address || null,
      professional_title: form.value.professional_title || null,
      description: form.value.description || null
    })
  } finally {
    loading.value = false
  }
}

function portfolioTitle(item: PortfolioItem): string {
  const d = item as any
  const category = d.job?.category?.name ?? ''
  const client = d.job?.client?.full_name ?? ''
  if (category && client) return `${category} — ${client}`
  return category || d.job?.title || 'Trabajo sin título'
}

function portfolioThumb(item: PortfolioItem): string | null {
  return item.before_photos[0] ?? item.after_photos[0] ?? null
}

function goToDetail(item: PortfolioItem) {
  router.push(`/professional/professionals/${auth.user!.id}/portfolio/${item.id}`)
}
</script>

<template>
  <div class="px-4 py-6">
    <!-- Header -->
    <div class="flex items-center gap-4 mb-6">
      <div class="w-16 h-16 rounded-full bg-terracota/20 flex items-center justify-center text-2xl font-bold text-terracota">
        {{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}
      </div>
      <div>
        <h1 class="text-xl font-bold text-dark">{{ auth.profile?.full_name }}</h1>
        <p class="text-sm text-azul-medio">{{ auth.profile?.professional_title }}</p>
        <p class="text-xs text-azul-medio/60">DNI {{ auth.profile?.dni }}</p>
      </div>
    </div>

    <!-- Stats -->
    <AppCard class="mb-5">
      <div class="grid grid-cols-3 divide-x divide-azul-medio/20 text-center">
        <div>
          <p class="text-xl font-bold text-dark">⭐ {{ Number(auth.profile?.rating_avg ?? 0).toFixed(1) }}</p>
          <p class="text-xs text-azul-medio mt-0.5">Calificación</p>
        </div>
        <div>
          <p class="text-xl font-bold text-dark">{{ auth.profile?.rating_count ?? 0 }}</p>
          <p class="text-xs text-azul-medio mt-0.5">Reseñas</p>
        </div>
        <div>
          <p class="text-xl font-bold text-dark">{{ auth.profile?.cancelled_jobs_count ?? 0 }}</p>
          <p class="text-xs text-azul-medio mt-0.5">Cancelados</p>
        </div>
      </div>
    </AppCard>

    <!-- Rubros -->
    <div class="mb-5">
      <h2 class="text-sm font-semibold text-dark mb-2">Mis rubros</h2>
      <AppSpinner v-if="loadingCats" size="sm" />
      <div v-else class="flex flex-wrap gap-2">
        <button
          v-for="cat in allCategories"
          :key="cat.id"
          type="button"
          :class="[
            'px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
            myCategories.includes(cat.id)
              ? 'bg-terracota text-white border-terracota'
              : 'bg-white text-azul-medio border-azul-medio/25 hover:border-terracota/50'
          ]"
          @click="toggleCategory(cat.id)"
        >
          {{ cat.name }}
        </button>
      </div>
    </div>

    <!-- Formulario -->
    <form @submit.prevent="save" class="flex flex-col gap-4 mb-6">
      <AppInput v-model="form.full_name" label="Nombre completo" required />
      <AppInput v-model="form.professional_title" label="Título profesional" />
      <AppInput v-model="form.phone" label="Teléfono" type="tel" />
      <div class="grid grid-cols-2 gap-3">
        <AppInput v-model="form.city" label="Ciudad" />
        <AppInput v-model="form.province" label="Provincia" />
      </div>
      <AppInput v-model="form.address" label="Dirección" />
      <div>
        <label class="text-sm font-medium text-azul-medio block mb-1">Descripción</label>
        <textarea
          v-model="form.description"
          rows="3"
          placeholder="Contá tu experiencia..."
          class="w-full rounded-md border border-azul-medio/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        />
      </div>
      <AppButton type="submit" :loading="loading" full>Guardar cambios</AppButton>
    </form>

    <!-- Galería de trabajos -->
    <div class="mb-6">
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-base font-semibold text-dark">Mis trabajos realizados</h2>
        <span class="text-xs text-azul-medio">{{ portfolioItems.length }} publicados</span>
      </div>

      <AppSpinner v-if="loadingPortfolio" size="sm" />

      <div v-else-if="!portfolioItems.length" class="text-center py-10 bg-crema/60 rounded-xl">
        <span class="text-3xl block mb-2">🗂️</span>
        <p class="text-sm font-medium text-dark">Todavía no tenés trabajos en tu galería</p>
        <p class="text-xs text-azul-medio mt-1">Los trabajos se agregarán desde el backoffice</p>
      </div>

      <div v-else class="flex flex-col gap-3">
        <button
          v-for="item in portfolioItems"
          :key="item.id"
          type="button"
          class="flex items-center gap-3 bg-white rounded-xl border border-azul-medio/20 p-3 text-left active:scale-[0.99] transition-all w-full"
          @click="goToDetail(item)"
        >
          <!-- Thumbnail -->
          <div class="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-crema">
            <img
              v-if="portfolioThumb(item)"
              :src="portfolioThumb(item)!"
              class="w-full h-full object-cover"
              :alt="portfolioTitle(item)"
            />
            <div v-else class="w-full h-full flex items-center justify-center text-azul-medio/40 text-xl">
              📷
            </div>
          </div>

          <!-- Info -->
          <div class="flex-1 min-w-0">
            <p class="font-semibold text-dark text-sm leading-tight truncate">
              {{ portfolioTitle(item) }}
            </p>
            <p class="text-xs text-azul-medio mt-0.5">
              {{ item.before_photos.length + item.after_photos.length }}
              foto{{ item.before_photos.length + item.after_photos.length !== 1 ? 's' : '' }}
            </p>
            <span
              v-if="!item.is_visible"
              class="text-[10px] font-semibold text-azul-medio/60 bg-azul-medio/10 px-2 py-0.5 rounded-full"
            >
              Oculto
            </span>
          </div>

          <span class="text-azul-medio/50 text-lg shrink-0">›</span>
        </button>
      </div>
    </div>

    <!-- Mi plan -->
    <AppCard class="mb-2">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm font-semibold text-dark">Mi plan</p>
          <p class="text-xs text-azul-medio mt-0.5">
            {{ auth.isPremium ? '⚡ Premium activo' : 'Gratuito · 1 rubro máximo' }}
          </p>
        </div>
        <button
          type="button"
          class="text-xs font-semibold text-azul-acero hover:underline"
          @click="router.push('/professional/plans')"
        >
          {{ auth.isPremium ? 'Ver plan' : 'Upgradear →' }}
        </button>
      </div>
    </AppCard>

    <AppButton variant="danger" full class="mt-4" @click="logout">
      Cerrar sesión
    </AppButton>
  </div>
</template>
