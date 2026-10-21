<script setup lang="ts">
import AppIcon from './AppIcon.vue'

// Botón que abre el panel de filtros. Discreto (con borde), y con la cantidad
// de filtros activos en lugar de un puntito. Sin `label` queda solo el ícono.
defineProps<{ activeCount: number; label?: string }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    class="relative shrink-0 inline-flex items-center gap-1.5 rounded-button border border-azul-medio/25 bg-white text-dark text-sm font-semibold hover:border-azul-acero/50 active:scale-95 transition-all"
    :class="label ? 'px-3.5 py-1.5' : 'w-9 h-9 justify-center'"
    :aria-label="label ? undefined : `Filtros${activeCount ? ` (${activeCount} activos)` : ''}`"
    @click="$emit('click')"
  >
    <AppIcon name="sliders" :size="16" />
    <!-- En pantallas muy angostas queda solo el ícono, para que la fila entre entera -->
    <span v-if="label" class="max-[359px]:sr-only">{{ label }}</span>
    <span
      v-if="activeCount"
      class="min-w-[18px] h-[18px] px-1 rounded-full bg-azul-acero text-white text-[10px] font-bold flex items-center justify-center"
      :class="label ? '' : 'absolute -top-1 -right-1'"
    >
      {{ activeCount }}
    </span>
  </button>
</template>
