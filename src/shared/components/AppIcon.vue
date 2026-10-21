<script setup lang="ts">
import { computed } from 'vue'
import { ICONS, type IconName } from '@/shared/utils/icons'

// Ícono de línea de la app (en lugar de emojis). Tabla de trazos: utils/icons.ts
const props = withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 16 })

const markup = computed(() => ICONS[props.name])
</script>

<template>
  <!-- markup sale de la tabla fija de utils/icons.ts, nunca de datos del usuario -->
  <svg
    aria-hidden="true"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="shrink-0"
    v-html="markup"
  />
</template>
