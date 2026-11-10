<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { supabase } from '@/lib/supabase'
import type { PortfolioItem } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import PortfolioCarousel from '@/shared/components/PortfolioCarousel.vue'
import type { CarouselPhoto } from '@/shared/components/PortfolioCarousel.vue'

const props = defineProps<{ id: string; itemId: string }>()
const route = useRoute()
// Sin historial (se entró por un link): al perfil público del profesional
const profileRoute = computed(() => route.path.replace(/\/portfolio\/[^/]+$/, ''))

const item = ref<PortfolioItem | null>(null)
const review = ref<{ rating: number; comment: string | null; client_name: string | null } | null>(null)
const loading = ref(true)

onMounted(async () => {
  const { data } = await supabase
    .from('portfolio_items')
    .select(`
      *,
      job:jobs(
        id, title,
        category:service_categories(name),
        client:profiles!jobs_client_id_fkey(id, full_name, avatar_url)
      )
    `)
    .eq('id', props.itemId)
    .single()

  item.value = data as PortfolioItem

  if (data?.job_id) {
    const { data: rev } = await supabase
      .from('reviews')
      .select('rating, comment')
      .eq('job_id', data.job_id)
      .eq('reviewed_id', data.professional_id)
      .maybeSingle()

    if (rev) {
      review.value = {
        ...rev,
        client_name: (data as any).job?.client?.full_name ?? null
      }
    }
  }

  loading.value = false
})

const title = computed(() => {
  const d = item.value as any
  const category = d?.job?.category?.name ?? ''
  const clientName = d?.job?.client?.full_name ?? ''
  if (category && clientName) return `${category} — ${clientName}`
  return category || d?.job?.title || 'Trabajo'
})

const photos = computed<CarouselPhoto[]>(() => {
  if (!item.value) return []
  const before = item.value.before_photos.map(url => ({ url, label: 'Antes' }))
  const after = item.value.after_photos.map(url => ({ url, label: 'Después' }))
  return [...before, ...after]
})

const stars = computed(() => {
  const n = Math.round(review.value?.rating ?? 0)
  return Array.from({ length: 5 }, (_, i) => i < n)
})
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title-tag="p" title="Trabajo realizado" :fallback="profileRoute" />

    <div class="flex-1 min-h-0 overflow-y-auto pt-5 pb-8">
    <AppSpinner v-if="loading" class="py-16" />

    <template v-else-if="item">
      <!-- Carrusel -->
      <div class="px-4 mb-5">
        <PortfolioCarousel v-if="photos.length" :photos="photos" />
        <div
          v-else
          class="h-64 rounded-xl bg-crema flex flex-col items-center justify-center gap-2 text-azul-medio"
        >
          <AppIcon name="image" :size="40" />
          <p class="text-sm">Sin fotos cargadas</p>
        </div>
      </div>

      <!-- Título -->
      <div class="px-4 mb-6">
        <h1 class="text-xl font-bold text-dark leading-tight">{{ title }}</h1>
      </div>

      <!-- Review -->
      <div class="px-4">
        <h2 class="text-sm font-semibold text-dark mb-3">Calificación del cliente</h2>

        <div v-if="review" class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4">
          <!-- Reviewer -->
          <div class="flex items-center gap-3 mb-3">
            <div class="w-9 h-9 rounded-full bg-azul-acero/15 flex items-center justify-center font-bold text-azul-acero text-sm shrink-0">
              {{ review.client_name?.charAt(0)?.toUpperCase() ?? '?' }}
            </div>
            <p class="font-medium text-dark text-sm">{{ review.client_name ?? 'Cliente' }}</p>
          </div>

          <!-- Stars -->
          <div class="flex gap-0.5 mb-2">
            <AppIcon
              v-for="(filled, i) in stars"
              :key="i"
              name="star"
              :size="20"
              :filled="filled"
              :class="filled ? 'text-amarillo' : 'text-azul-medio/30'"
            />
          </div>

          <!-- Comment -->
          <p v-if="review.comment" class="text-sm text-azul-medio leading-relaxed italic">
            "{{ review.comment }}"
          </p>
          <p v-else class="text-sm text-azul-medio/60 italic">Sin comentario escrito</p>
        </div>

        <AppEmptyState v-else class="bg-white rounded-xl shadow-sm border border-azul-gris/10" icon="star" title="Este trabajo aún no tiene calificación" compact />
      </div>
    </template>

    <AppEmptyState v-else icon="images" title="No se encontró el trabajo" />
    </div>
  </div>
</template>
