<script setup lang="ts">
import AppIcon from './AppIcon.vue'

const SIZES = { sm: 16, md: 32 } as const

withDefaults(defineProps<{ size?: 'sm' | 'md' }>(), {
  size: 'md'
})
</script>

<template>
  <div class="flex items-center justify-center" role="status" aria-label="Cargando">
    <AppIcon name="spinner" :size="SIZES[size]" class="animate-spin text-azul-acero" />
  </div>
</template>
