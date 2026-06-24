<script setup lang="ts">
import { computed } from 'vue'
import type { Job } from '@/types/database'
import { urgencyLabel, timeAgo } from '@/shared/utils/formatters'

const props = defineProps<{
  job: Job
  variant?: 'client' | 'professional'
}>()

defineEmits<{ click: [] }>()

// Estilo del punto/color de urgencia (pill blanca + punto de color)
const urgencyDot = computed(() => {
  const map: Record<string, string> = {
    urgente: 'bg-terracota',
    esta_semana: 'bg-amber-500',
    flexible: 'bg-azul-medio/50'
  }
  return map[props.job.urgency] ?? 'bg-azul-medio/50'
})
const urgencyText = computed(() => {
  const map: Record<string, string> = {
    urgente: 'text-terracota',
    esta_semana: 'text-amber-600',
    flexible: 'text-azul-medio'
  }
  return map[props.job.urgency] ?? 'text-azul-medio'
})

const pendingQuotes = computed(() =>
  (props.job.quotes ?? []).filter(q => q.status === 'pending').length
)
const locationText = computed(() =>
  [props.job.city, props.job.province].filter(Boolean).join(', ')
)
</script>

<template>
  <div
    class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] active:scale-[0.99] cursor-pointer transition-all hover:shadow-md"
    @click="$emit('click')"
  >
    <!-- Badges -->
    <div class="flex items-center gap-2 mb-3">
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium text-dark">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="text-azul-medio">
          <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-6 6a1.4 1.4 0 0 0 2 2l6-6a4 4 0 0 0 5.4-5.4l-2.3 2.3-2-2 2.3-2.3z" />
        </svg>
        {{ job.category?.name }}
      </span>
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium" :class="urgencyText">
        <span class="w-1.5 h-1.5 rounded-full" :class="urgencyDot" />
        {{ urgencyLabel(job.urgency) }}
      </span>
    </div>

    <!-- Título -->
    <p class="font-bold text-dark text-[15px] leading-snug mb-1">{{ job.title }}</p>

    <!-- Meta -->
    <p class="text-xs text-azul-medio">
      {{ locationText }}<span v-if="locationText"> · </span>publicado {{ timeAgo(job.created_at) }}
    </p>

    <!-- Footer cliente: presupuestos -->
    <template v-if="variant !== 'professional'">
      <div class="mt-3 pt-3 border-t border-azul-medio/10 flex items-center justify-between">
        <span
          v-if="pendingQuotes > 0"
          class="inline-flex items-center px-3 py-1.5 rounded-full bg-azul-acero text-white text-xs font-semibold"
        >
          {{ pendingQuotes }} {{ pendingQuotes === 1 ? 'presupuesto' : 'presupuestos nuevos' }}
        </span>
        <span v-else class="text-xs text-azul-medio/70">Sin presupuestos aún · esperando</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-azul-medio/40">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </div>
    </template>

    <!-- Footer profesional: info del cliente -->
    <div v-else-if="job.client" class="mt-3 pt-3 border-t border-azul-medio/10 flex items-center gap-2">
      <div class="w-6 h-6 rounded-full bg-crema-dark flex items-center justify-center text-xs font-bold text-azul-medio">
        {{ job.client.full_name?.charAt(0) }}
      </div>
      <span class="text-xs text-azul-medio">{{ job.client.full_name }}</span>
      <span v-if="(job.client as any).rating_avg" class="text-xs text-azul-medio/60 ml-auto">
        ⭐ {{ Number((job.client as any).rating_avg).toFixed(1) }}
      </span>
    </div>
  </div>
</template>
