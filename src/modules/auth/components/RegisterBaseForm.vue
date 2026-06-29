<script setup lang="ts">
import { computed } from 'vue'
import type { RegisterBaseForm } from '@/modules/auth/types'
import AppInput from '@/shared/components/AppInput.vue'

const props = defineProps<{ modelValue: RegisterBaseForm; emailError?: string }>()
const emit = defineEmits<{ 'update:modelValue': [v: RegisterBaseForm]; emailBlur: [] }>()

// 2da capa de validación (por si un valor inválido se cuela burlando la sanitización)
const nameError = computed(() =>
  /\d/.test(props.modelValue.full_name) ? 'El nombre no puede contener números.' : undefined
)
const phoneError = computed(() =>
  /[a-zA-Z]/.test(props.modelValue.phone) ? 'El teléfono no puede contener letras.' : undefined
)

// Solo letras, espacios y acentos (sin números ni símbolos)
const onlyLetters = (v: string) => v.replace(/[^\p{L}\s'.-]/gu, '')
// Solo dígitos y símbolos de teléfono (sin letras)
const onlyPhone = (v: string) => v.replace(/[^\d+\-\s()]/g, '')
// Solo dígitos
const onlyDigits = (v: string) => v.replace(/\D/g, '')

function update(field: keyof RegisterBaseForm, value: string) {
  let clean = value
  if (field === 'full_name') clean = onlyLetters(value)
  else if (field === 'phone') clean = onlyPhone(value)
  else if (field === 'dni') clean = onlyDigits(value)
  emit('update:modelValue', { ...props.modelValue, [field]: clean })
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h2 class="text-xl font-bold text-dark text-center">Ingresá tus datos</h2>

    <AppInput
      :model-value="modelValue.full_name"
      label="Nombre completo"
      placeholder="Juan Pérez"
      :error="nameError"
      required
      @update:model-value="update('full_name', $event)"
    />
    <AppInput
      :model-value="modelValue.dni"
      label="DNI"
      placeholder="12345678"
      type="tel"
      hint="Sin puntos ni espacios"
      required
      @update:model-value="update('dni', $event)"
    />
    <AppInput
      :model-value="modelValue.phone"
      label="Teléfono"
      placeholder="+54 9 11 1234-5678"
      type="tel"
      :error="phoneError"
      @update:model-value="update('phone', $event)"
    />
    <AppInput
      :model-value="modelValue.email"
      label="Email"
      type="email"
      placeholder="tu@email.com"
      :error="emailError"
      required
      @update:model-value="update('email', $event)"
      @blur="emit('emailBlur')"
    />
    <AppInput
      :model-value="modelValue.password"
      label="Contraseña"
      type="password"
      placeholder="Mínimo 8 caracteres"
      required
      @update:model-value="update('password', $event)"
    />
    <AppInput
      :model-value="modelValue.password_confirm"
      label="Repetir contraseña"
      type="password"
      placeholder="••••••••"
      :error="modelValue.password_confirm && modelValue.password !== modelValue.password_confirm ? 'Las contraseñas no coinciden' : undefined"
      required
      @update:model-value="update('password_confirm', $event)"
    />
  </div>
</template>
