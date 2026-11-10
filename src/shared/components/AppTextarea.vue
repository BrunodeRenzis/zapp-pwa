<script setup lang="ts">
import { computed, useId } from 'vue'

// Campo de texto largo, igual que AppInput: mismo borde, error y ayuda debajo.
// Con maxlength, el contador aparece cerca del límite (para no recargar el formulario).
const props = withDefaults(defineProps<{
  modelValue?: string
  label?: string
  placeholder?: string
  rows?: number
  maxlength?: number
  error?: string
  hint?: string
  required?: boolean
  disabled?: boolean
  // Para unir una etiqueta propia de la pantalla: <label :for="id"> o un título con aria-labelledby
  id?: string
  labelledby?: string
}>(), { rows: 3 })

defineEmits<{ 'update:modelValue': [value: string]; blur: [] }>()

const autoId = useId()
const id = computed(() => props.id ?? autoId)
const length = computed(() => props.modelValue?.length ?? 0)
const showCount = computed(() => !!props.maxlength && length.value >= props.maxlength * 0.8)
const describedBy = computed(() => {
  if (props.error) return `${id.value}-error`
  if (props.hint) return `${id.value}-hint`
  return undefined
})
</script>

<template>
  <div class="flex flex-col gap-1">
    <label v-if="label" :for="id" class="text-sm font-medium text-azul-gris">
      {{ label }}
      <span v-if="required" class="text-terracota ml-0.5" aria-hidden="true">*</span>
    </label>
    <textarea
      :id="id"
      :value="modelValue"
      :rows="rows"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :disabled="disabled"
      :required="required"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="describedBy"
      :aria-labelledby="labelledby"
      :class="[
        'w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 resize-none disabled:bg-crema-dark disabled:cursor-not-allowed',
        error ? 'border-red-400 focus:ring-red-400' : 'border-azul-gris/25 hover:border-azul-gris/40 focus:ring-azul-acero'
      ]"
      @input="$emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
      @blur="$emit('blur')"
    />
    <div v-if="error || hint || showCount" class="flex items-start gap-3">
      <p v-if="error" :id="`${id}-error`" class="text-xs text-red-500" role="alert">{{ error }}</p>
      <p v-else-if="hint" :id="`${id}-hint`" class="text-xs text-azul-gris/60">{{ hint }}</p>
      <span
        v-if="showCount"
        class="ml-auto shrink-0 text-xs tabular-nums"
        :class="length >= (maxlength ?? 0) ? 'text-red-500' : 'text-azul-gris/60'"
      >
        {{ length }}/{{ maxlength }}
      </span>
    </div>
  </div>
</template>
