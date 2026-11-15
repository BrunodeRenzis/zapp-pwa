<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { TONE_SOFT, type Tone } from '@/shared/utils/tones'
import AppIcon from './AppIcon.vue'

withDefaults(defineProps<{
  to: RouteLocationRaw
  title: string
  subtitle?: string
  tone?: Tone
}>(), {
  tone: 'azul'
})
</script>

<template>
  <RouterLink
    :to="to"
    class="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-crema/60 active:bg-crema"
  >
    <span class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" :class="TONE_SOFT[tone]">
      <slot name="icon" />
    </span>
    <span class="flex-1 min-w-0">
      <span class="block text-sm font-semibold text-dark">{{ title }}</span>
      <span v-if="subtitle" class="block text-xs text-azul-medio mt-0.5">{{ subtitle }}</span>
    </span>
    <AppIcon name="chevron-right" :size="18" class="text-azul-medio/50" />
  </RouterLink>
</template>
