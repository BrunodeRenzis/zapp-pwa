<script setup lang="ts">
import { ref, computed, useId } from 'vue'

const props = defineProps<{
  modelValue?: string | number
  label?: string
  placeholder?: string
  type?: string
  error?: string
  hint?: string
  disabled?: boolean
  required?: boolean
  icon?: string
  // Largo máximo, teclado del celular y autocompletado del navegador
  maxlength?: number
  inputmode?: 'text' | 'numeric' | 'tel' | 'email' | 'decimal' | 'search' | 'url'
  autocomplete?: string
  // Para unir una etiqueta propia de la pantalla (<label :for>) con el campo
  id?: string
}>()

defineEmits<{ 'update:modelValue': [value: string]; blur: [] }>()

const autoId = useId()
const inputId = computed(() => props.id ?? autoId)
const describedBy = computed(() => {
  if (props.error) return `${inputId.value}-error`
  if (props.hint) return `${inputId.value}-hint`
  return undefined
})

const showPassword = ref(false)
const isPassword = computed(() => props.type === 'password')
const resolvedType = computed(() => {
  if (isPassword.value) return showPassword.value ? 'text' : 'password'
  return props.type ?? 'text'
})
</script>

<template>
  <div class="flex flex-col gap-1">
    <label v-if="label" :for="inputId" class="text-sm font-medium text-azul-gris">
      {{ label }}
      <span v-if="required" class="text-terracota ml-0.5" aria-hidden="true">*</span>
    </label>
    <div class="relative">
      <span v-if="icon" class="absolute left-3 top-1/2 -translate-y-1/2 text-azul-gris/60 text-lg select-none pointer-events-none" aria-hidden="true">
        {{ icon }}
      </span>
      <input
        :id="inputId"
        :type="resolvedType"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :required="required"
        :maxlength="maxlength"
        :inputmode="inputmode"
        :autocomplete="autocomplete"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="describedBy"
        :class="[
          'w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero disabled:bg-crema-dark disabled:cursor-not-allowed',
          icon ? 'pl-9' : '',
          isPassword ? 'pr-10' : '',
          error ? 'border-red-400 focus:ring-red-400' : 'border-azul-gris/25 hover:border-azul-gris/40'
        ]"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        @blur="$emit('blur')"
      />
      <button
        v-if="isPassword"
        type="button"
        tabindex="-1"
        :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        :aria-pressed="showPassword"
        class="absolute right-3 top-1/2 -translate-y-1/2 text-azul-gris/50 hover:text-azul-gris transition-colors"
        @click="showPassword = !showPassword"
      >
        <svg v-if="!showPassword" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
          <circle cx="12" cy="12" r="3"/>
        </svg>
        <svg v-else aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
          <line x1="1" y1="1" x2="23" y2="23"/>
        </svg>
      </button>
    </div>
    <p v-if="error" :id="`${inputId}-error`" class="text-xs text-red-500" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="`${inputId}-hint`" class="text-xs text-azul-gris/60">{{ hint }}</p>
  </div>
</template>
