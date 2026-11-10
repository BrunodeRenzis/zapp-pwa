<script setup lang="ts">
import { useId } from 'vue'

export interface SelectOption {
  value: string | number
  label: string
}

defineProps<{
  modelValue?: string | number
  options: SelectOption[]
  label?: string
  placeholder?: string
  error?: string
  disabled?: boolean
  required?: boolean
}>()

defineEmits<{ 'update:modelValue': [value: string] }>()

const selectId = useId()
</script>

<template>
  <div class="flex flex-col gap-1">
    <label v-if="label" :for="selectId" class="text-sm font-medium text-azul-gris">
      {{ label }}
      <span v-if="required" class="text-terracota ml-0.5">*</span>
    </label>
    <select
      :id="selectId"
      :value="modelValue"
      :aria-invalid="error ? true : undefined"
      :disabled="disabled"
      :class="[
        'w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark transition focus:outline-none focus:ring-2 focus:ring-azul-acero disabled:bg-crema-dark disabled:cursor-not-allowed appearance-none',
        error ? 'border-red-400 focus:ring-red-400' : 'border-azul-gris/25 hover:border-azul-gris/40'
      ]"
      @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option v-if="placeholder" value="" disabled :selected="!modelValue">{{ placeholder }}</option>
      <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
    </select>
    <p v-if="error" class="text-xs text-red-500">{{ error }}</p>
  </div>
</template>
