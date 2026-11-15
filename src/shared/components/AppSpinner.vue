<script setup lang="ts">
import AppIcon from './AppIcon.vue'

const SIZES = { sm: 16, md: 32, lg: 48 } as const

withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg'; color?: string }>(), {
  size: 'md',
  color: 'text-azul-acero'
})
</script>

<template>
  <div class="flex items-center justify-center" role="status" aria-label="Cargando">
    <AppIcon name="spinner" :size="SIZES[size]" :class="['animate-spin', color]" />
  </div>
</template>
