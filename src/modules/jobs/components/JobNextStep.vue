<script setup lang="ts">
import type { NextStep } from '@/modules/jobs/utils/jobProgress'
import { TONE_SOFT, TONE_SOLID } from '@/shared/utils/tones'
import AppIcon from '@/shared/components/AppIcon.vue'

// Recuadro "próximo paso": qué tiene que hacer ahora quien mira el trabajo,
// con UNA acción principal (o ninguna, si le toca esperar a la otra parte).
defineProps<{ next: NextStep }>()
</script>

<template>
  <div class="flex items-center gap-2.5 rounded-lg px-3 py-2.5" :class="TONE_SOFT[next.tone]">
    <AppIcon :name="next.icon" :size="16" />
    <p class="flex-1 min-w-0 text-[13px] leading-snug">{{ next.text }}</p>
    <RouterLink
      v-if="next.action"
      :to="next.action.to"
      class="shrink-0 rounded-button px-3.5 py-1.5 text-xs font-semibold transition-colors active:scale-95"
      :class="TONE_SOLID[next.tone]"
    >
      {{ next.action.label }}
    </RouterLink>
  </div>
</template>
