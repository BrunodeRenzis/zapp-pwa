<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  modelValue: number
  readonly?: boolean
  size?: 'sm' | 'md' | 'lg'
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const hovered = ref(0)

const sizeClass = { sm: 'text-xl', md: 'text-3xl', lg: 'text-4xl' }

function pick(n: number) {
  if (!props.readonly) emit('update:modelValue', n)
}
</script>

<template>
  <div class="flex gap-1">
    <button
      v-for="n in 5"
      :key="n"
      type="button"
      :disabled="readonly"
      :class="[
        sizeClass[size ?? 'md'],
        'leading-none transition-transform',
        !readonly && 'hover:scale-110 active:scale-95',
        readonly && 'cursor-default'
      ]"
      @mouseenter="!readonly && (hovered = n)"
      @mouseleave="!readonly && (hovered = 0)"
      @click="pick(n)"
    >
      <span :class="n <= (hovered || modelValue) ? 'text-amarillo' : 'text-azul-medio/25'">★</span>
    </button>
  </div>
</template>
