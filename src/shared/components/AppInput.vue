<script setup lang="ts">
import { ref, computed, useId } from 'vue'
import AppIcon from './AppIcon.vue'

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
  maxlength?: number
  inputmode?: 'text' | 'numeric' | 'tel' | 'email' | 'decimal' | 'search' | 'url'
  autocomplete?: string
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
        <AppIcon v-if="!showPassword" name="eye" :size="16" />
        <AppIcon v-else name="eye-off" :size="16" />
      </button>
    </div>
    <p v-if="error" :id="`${inputId}-error`" class="text-xs text-red-500" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="`${inputId}-hint`" class="text-xs text-azul-gris/60">{{ hint }}</p>
  </div>
</template>
