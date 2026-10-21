<script setup lang="ts">
import CategoryIcon from './CategoryIcon.vue'

// Selector de rubro en grilla, cada uno con su ícono (reemplaza al <select>,
// que no puede mostrar íconos). v-model = id del rubro elegido.
defineProps<{
  modelValue: string
  categories: { id: string; name: string }[]
}>()

defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <div class="grid grid-cols-3 gap-2" role="radiogroup">
    <button
      v-for="cat in categories"
      :key="cat.id"
      type="button"
      role="radio"
      :aria-checked="modelValue === cat.id"
      class="flex flex-col items-center justify-center gap-1.5 px-2 py-3 rounded-lg border text-xs font-semibold transition-all active:scale-95"
      :class="modelValue === cat.id
        ? 'bg-azul-acero border-azul-acero text-white'
        : 'bg-white border-azul-medio/25 text-azul-medio hover:border-azul-acero/50'"
      @click="$emit('update:modelValue', cat.id)"
    >
      <CategoryIcon :name="cat.name" :size="22" />
      <span class="leading-tight text-center">{{ cat.name }}</span>
    </button>
  </div>
</template>
