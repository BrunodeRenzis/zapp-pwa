<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'

withDefaults(defineProps<{
  label?: string
  srText?: string
  inverted?: boolean
}>(), {
  label: 'Premium',
  srText: 'Función Premium'
})
</script>

<template>
  <span
    class="inline-flex items-center justify-center gap-0.5 rounded-full font-bold leading-none shrink-0 select-none"
    :class="[
      inverted ? 'bg-dark text-amarillo' : 'bg-amarillo text-dark',
      label ? 'text-[10px] px-1.5 py-[3px]' : 'w-4 h-4'
    ]"
    :title="srText"
  >
    <AppIcon name="bolt" :size="10" class="stroke-[2.5]" />
    <span v-if="label" aria-hidden="true">{{ label }}</span>
    <span class="sr-only">{{ srText }}</span>
  </span>
</template>
