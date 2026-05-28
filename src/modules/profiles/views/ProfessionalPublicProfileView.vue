<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import type { Profile, PortfolioItem } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppCard from '@/shared/components/AppCard.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()

const profile = ref<Profile | null>(null)
const portfolioItems = ref<PortfolioItem[]>([])
const categories = ref<string[]>([])
const loading = ref(true)

onMounted(async () => {
  const [profileRes, portfolioRes, catsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', props.id).single(),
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
      .eq('professional_id', props.id)
      .eq('is_visible', true)
      .order('created_at', { ascending: false }),
    supabase
      .from('professional_services')
      .select('category:service_categories(name)')
      .eq('professional_id', props.id)
  ])

  profile.value = profileRes.data as Profile

  const items = (portfolioRes.data ?? []) as PortfolioItem[]
  const jobIds = items.map(i => i.job_id).filter(Boolean) as string[]

  if (jobIds.length) {
    const { data: reviews } = await supabase
      .from('reviews')
      .select('job_id, rating, comment')
      .eq('reviewed_id', props.id)
      .in('job_id', jobIds)

    const reviewMap = Object.fromEntries((reviews ?? []).map(r => [r.job_id, r]))
    portfolioItems.value = items.map(item => ({
      ...item,
      review: item.job_id ? reviewMap[item.job_id] ?? null : null
    }))
  } else {
    portfolioItems.value = items
  }

  categories.value = (catsRes.data ?? [])
    .map((s: any) => s.category?.name)
    .filter(Boolean)

  loading.value = false
})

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
  const base = router.currentRoute.value.path.startsWith('/professional')
    ? `/professional/professionals/${props.id}/portfolio/${item.id}`
    : `/client/professionals/${props.id}/portfolio/${item.id}`
  router.push(base)
}
</script>

<template>
  <div class="px-4 py-6">
    <button class="flex items-center gap-1 text-azul-gris text-sm mb-5" @click="router.back()">
      ← Volver
    </button>

    <AppSpinner v-if="loading" class="py-16" />

    <template v-else-if="profile">
      <!-- Header -->
      <div class="flex items-center gap-4 mb-5">
        <div class="w-16 h-16 rounded-full bg-terracota/20 flex items-center justify-center text-2xl font-bold text-terracota shrink-0">
          {{ profile.avatar_url
            ? ''
            : profile.full_name?.charAt(0)?.toUpperCase() ?? '?' }}
          <img
            v-if="profile.avatar_url"
            :src="profile.avatar_url"
            class="w-full h-full object-cover rounded-full"
          />
        </div>
        <div>
          <h1 class="text-xl font-bold text-dark leading-tight">{{ profile.full_name }}</h1>
          <p class="text-sm text-azul-gris">{{ profile.professional_title }}</p>
          <p v-if="profile.city" class="text-xs text-azul-gris/60 mt-0.5">
            📍 {{ [profile.city, profile.province].filter(Boolean).join(', ') }}
          </p>
        </div>
      </div>

      <!-- Stats -->
      <AppCard class="mb-5">
        <div class="grid grid-cols-3 divide-x divide-azul-gris/10 text-center">
          <div>
            <p class="text-xl font-bold text-dark">⭐ {{ Number(profile.rating_avg ?? 0).toFixed(1) }}</p>
            <p class="text-xs text-azul-gris mt-0.5">Calificación</p>
          </div>
          <div>
            <p class="text-xl font-bold text-dark">{{ profile.rating_count ?? 0 }}</p>
            <p class="text-xs text-azul-gris mt-0.5">Reseñas</p>
          </div>
          <div>
            <p class="text-xl font-bold text-dark">{{ profile.cancelled_jobs_count ?? 0 }}</p>
            <p class="text-xs text-azul-gris mt-0.5">Cancelados</p>
          </div>
        </div>
      </AppCard>

      <!-- Descripción -->
      <div v-if="profile.description" class="mb-5">
        <h2 class="text-sm font-semibold text-dark mb-2">Sobre mí</h2>
        <p class="text-sm text-azul-gris leading-relaxed">{{ profile.description }}</p>
      </div>

      <!-- Categorías -->
      <div v-if="categories.length" class="mb-6">
        <h2 class="text-sm font-semibold text-dark mb-2">Rubros</h2>
        <div class="flex flex-wrap gap-2">
          <span
            v-for="cat in categories"
            :key="cat"
            class="px-3 py-1.5 rounded-full text-xs font-medium bg-terracota/10 text-terracota border border-terracota/20"
          >
            {{ cat }}
          </span>
        </div>
      </div>

      <!-- Galería de trabajos -->
      <div>
        <h2 class="text-base font-semibold text-dark mb-3">Trabajos realizados</h2>

        <!-- Empty state -->
        <div
          v-if="!portfolioItems.length"
          class="text-center py-12 text-azul-gris/60 bg-crema/60 rounded-xl"
        >
          <span class="text-4xl block mb-3">🗂️</span>
          <p class="font-medium text-sm text-dark">
            {{ profile.full_name }} no tiene trabajos cargados aún en la galería
          </p>
          <p class="text-xs mt-1 text-azul-gris/50">
            Los trabajos aparecerán aquí una vez que sean publicados
          </p>
        </div>

        <!-- Lista de trabajos -->
        <div v-else class="flex flex-col gap-3">
          <button
            v-for="item in portfolioItems"
            :key="item.id"
            type="button"
            class="flex items-center gap-3 bg-white rounded-xl border border-azul-gris/15 p-3 text-left active:scale-[0.99] transition-all w-full"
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
              <div v-else class="w-full h-full flex items-center justify-center text-azul-gris/30 text-xl">
                📷
              </div>
            </div>

            <!-- Info -->
            <div class="flex-1 min-w-0">
              <p class="font-semibold text-dark text-sm leading-tight truncate">
                {{ portfolioTitle(item) }}
              </p>
              <p class="text-xs text-azul-gris/60 mt-0.5">
                {{ item.before_photos.length + item.after_photos.length }} foto{{ item.before_photos.length + item.after_photos.length !== 1 ? 's' : '' }}
              </p>
            </div>

            <!-- Arrow -->
            <span class="text-azul-gris/30 text-lg shrink-0">›</span>
          </button>
        </div>
      </div>
    </template>

    <div v-else class="text-center py-16 text-azul-gris/60 text-sm">
      No se encontró el perfil del profesional
    </div>
  </div>
</template>
