<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import type { PortfolioItem } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import PortfolioCarousel from '@/shared/components/PortfolioCarousel.vue'
import type { CarouselPhoto } from '@/shared/components/PortfolioCarousel.vue'

const props = defineProps<{ id: string; itemId: string }>()
const router = useRouter()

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
  <div class="pb-8">
    <!-- Back -->
    <div class="px-4 py-4">
      <button class="inline-flex items-center gap-1 bg-terracota hover:bg-terracota-dark text-white text-sm font-semibold px-3.5 py-1.5 rounded-button active:scale-95 transition-all mb-3" @click="router.back()">
        ← Volver
      </button>
    </div>

    <AppSpinner v-if="loading" class="py-16" />

    <template v-else-if="item">
      <!-- Carrusel -->
      <div class="px-4 mb-5">
        <PortfolioCarousel v-if="photos.length" :photos="photos" />
        <div
          v-else
          class="h-64 rounded-xl bg-crema flex flex-col items-center justify-center gap-2 text-azul-medio"
        >
          <span class="text-4xl">📷</span>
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

        <div v-if="review" class="bg-white rounded-xl border border-azul-medio/20 p-4">
          <!-- Reviewer -->
          <div class="flex items-center gap-3 mb-3">
            <div class="w-9 h-9 rounded-full bg-azul-acero/15 flex items-center justify-center font-bold text-azul-acero text-sm shrink-0">
              {{ review.client_name?.charAt(0)?.toUpperCase() ?? '?' }}
            </div>
            <p class="font-medium text-dark text-sm">{{ review.client_name ?? 'Cliente' }}</p>
          </div>

          <!-- Stars -->
          <div class="flex gap-0.5 mb-2">
            <span
              v-for="(filled, i) in stars"
              :key="i"
              :class="filled ? 'text-amarillo' : 'text-azul-medio/30'"
              class="text-xl leading-none"
            >★</span>
          </div>

          <!-- Comment -->
          <p v-if="review.comment" class="text-sm text-azul-medio leading-relaxed italic">
            "{{ review.comment }}"
          </p>
          <p v-else class="text-sm text-azul-medio/60 italic">Sin comentario escrito</p>
        </div>

        <div v-else class="text-sm text-azul-medio text-center py-6 bg-crema/60 rounded-xl">
          Este trabajo aún no tiene calificación
        </div>
      </div>
    </template>

    <div v-else class="text-center py-16 text-azul-medio text-sm px-4">
      No se encontró el trabajo
    </div>
  </div>
</template>
