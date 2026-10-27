<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '@/shared/components/AppIcon.vue'

const props = defineProps<{
  modelValue: number
  readonly?: boolean
  size?: 'sm' | 'md' | 'lg'
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const hovered = ref(0)

const iconSize = { sm: 20, md: 28, lg: 36 }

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
        'leading-none transition-transform',
        !readonly && 'hover:scale-110 active:scale-95',
        readonly && 'cursor-default'
      ]"
      :aria-label="`${n} de 5`"
      @mouseenter="!readonly && (hovered = n)"
      @mouseleave="!readonly && (hovered = 0)"
      @click="pick(n)"
    >
      <AppIcon
        name="star"
        :size="iconSize[size ?? 'md']"
        :filled="n <= (hovered || modelValue)"
        :class="n <= (hovered || modelValue) ? 'text-amarillo' : 'text-azul-medio/30'"
      />
    </button>
  </div>
</template>
