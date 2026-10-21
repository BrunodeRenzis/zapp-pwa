<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { TONE_SOFT, type Tone } from '@/shared/utils/tones'

// Fila de menú que se toca entera (no solo un link chico): ícono de color,
// título, subtítulo y flecha. Se agrupan varias dentro de una AppCard sin
// padding con `divide-y`, como en "Mi perfil".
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
    <svg
      aria-hidden="true"
      width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
      class="shrink-0 text-azul-medio/50"
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  </RouterLink>
</template>
