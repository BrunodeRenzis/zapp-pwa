<script setup lang="ts">
type Color = 'amarillo' | 'terracota' | 'azul-gris' | 'azul-acero' | 'green' | 'red' | 'gray'

withDefaults(defineProps<{ color?: Color }>(), { color: 'gray' })
</script>

<template>
  <span :class="[
    'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
    {
      'bg-yellow-100 text-yellow-800': color === 'amarillo',
      'bg-orange-100 text-terracota': color === 'terracota',
      'bg-slate-100 text-azul-gris': color === 'azul-gris',
      'bg-blue-100 text-azul-acero': color === 'azul-acero',
      'bg-green-100 text-green-700': color === 'green',
      'bg-red-100 text-red-600': color === 'red',
      'bg-gray-100 text-gray-600': color === 'gray'
    }
  ]">
    <slot />
  </span>
</template>
