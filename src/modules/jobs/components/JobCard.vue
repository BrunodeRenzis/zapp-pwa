<script setup lang="ts">
import type { Job } from '@/types/database'
import { urgencyLabel, urgencyColor, jobStatusLabel, jobStatusColor, timeAgo } from '@/shared/utils/formatters'

defineProps<{
  job: Job
  variant?: 'client' | 'professional'
}>()

defineEmits<{ click: [] }>()
</script>

<template>
  <div
    class="bg-white rounded-xl border border-azul-gris/10 p-4 shadow-sm active:scale-[0.99] cursor-pointer transition-all hover:shadow-md"
    @click="$emit('click')"
  >
    <div class="flex items-start justify-between gap-2 mb-2">
      <div class="flex-1 min-w-0">
        <p class="font-semibold text-dark text-sm truncate">{{ job.title }}</p>
        <p class="text-xs text-azul-gris mt-0.5">{{ job.category?.name }}</p>
      </div>
      <span :class="['text-xs px-2 py-0.5 rounded-full font-medium shrink-0', urgencyColor(job.urgency)]">
        {{ urgencyLabel(job.urgency) }}
      </span>
    </div>

    <p class="text-sm text-azul-gris line-clamp-2 mb-3">{{ job.description }}</p>

    <div class="flex items-center justify-between">
      <div class="flex items-center gap-1 text-xs text-azul-gris/70">
        <span>📍</span>
        <span>{{ job.city }}{{ job.province ? ', ' + job.province : '' }}</span>
      </div>
      <div class="flex items-center gap-2">
        <span :class="['text-xs px-2 py-0.5 rounded-full font-medium', jobStatusColor(job.status)]">
          {{ jobStatusLabel(job.status) }}
        </span>
        <span class="text-xs text-azul-gris/50">{{ timeAgo(job.created_at) }}</span>
      </div>
    </div>

    <!-- Professional view: show client info -->
    <div v-if="variant === 'professional' && job.client" class="mt-3 pt-3 border-t border-azul-gris/10 flex items-center gap-2">
      <div class="w-6 h-6 rounded-full bg-crema-dark flex items-center justify-center text-xs font-bold text-azul-gris">
        {{ job.client.full_name?.charAt(0) }}
      </div>
      <span class="text-xs text-azul-gris">{{ job.client.full_name }}</span>
      <span v-if="(job.client as any).rating_avg" class="text-xs text-azul-gris/60 ml-auto">
        ⭐ {{ Number((job.client as any).rating_avg).toFixed(1) }}
      </span>
    </div>
  </div>
</template>
