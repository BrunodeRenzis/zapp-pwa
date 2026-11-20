<script setup lang="ts">
defineProps<{ label: string }>()

const on = defineModel<boolean>({ required: true })
</script>

<template>
  <button
    type="button"
    class="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-button text-[13px] font-semibold border transition-colors whitespace-nowrap"
    :class="on
      ? 'bg-azul-acero border-azul-acero text-white'
      : 'bg-white border-azul-medio/25 text-dark hover:border-azul-acero/50'"
    :aria-pressed="on"
    @click="on = !on"
  >
    <slot>{{ label }}</slot>
  </button>
</template>
