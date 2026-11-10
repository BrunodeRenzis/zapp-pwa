<script setup lang="ts">
import type { RegisterBaseForm } from '@/modules/auth/types'
import AppInput from '@/shared/components/AppInput.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import {
  LIMITS, onlyLetters, onlyDigits, onlyPhone,
  fullNameError, dniError as dniFormatError, phoneError, emailError as emailFormatError, newPasswordError, passwordConfirmError
} from '@/shared/utils/validation'

// emailError / dniError: "ya está registrado" (lo chequea RegisterView contra la base)
const props = defineProps<{ modelValue: RegisterBaseForm; emailError?: string; dniError?: string }>()
const emit = defineEmits<{ 'update:modelValue': [v: RegisterBaseForm]; emailBlur: []; dniBlur: [] }>()

// Cada campo muestra su error al salir de él o al tocar "Continuar" (validate, desde RegisterView)
const { errors, touch, validate } = useFormErrors({
  full_name: () => fullNameError(props.modelValue.full_name),
  dni: () => dniFormatError(props.modelValue.dni),
  phone: () => phoneError(props.modelValue.phone),
  email: () => emailFormatError(props.modelValue.email),
  password: () => newPasswordError(props.modelValue.password),
  password_confirm: () => passwordConfirmError(props.modelValue.password, props.modelValue.password_confirm)
})
defineExpose({ validate })

// Al escribir se saca lo que nunca puede ir: números en el nombre, letras en el DNI o el teléfono
function update(field: keyof RegisterBaseForm, value: string) {
  let clean = value
  if (field === 'full_name') clean = onlyLetters(value)
  else if (field === 'phone') clean = onlyPhone(value)
  else if (field === 'dni') clean = onlyDigits(value)
  emit('update:modelValue', { ...props.modelValue, [field]: clean })
}

function onEmailBlur() {
  touch('email')
  emit('emailBlur')
}

function onDniBlur() {
  touch('dni')
  emit('dniBlur')
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h1 class="text-xl font-bold text-dark text-center">Ingresá tus datos</h1>

    <AppInput
      :model-value="modelValue.full_name"
      label="Nombre completo"
      placeholder="Juan Pérez"
      :error="errors.full_name"
      :maxlength="LIMITS.fullName"
      autocomplete="name"
      required
      @update:model-value="update('full_name', $event)"
      @blur="touch('full_name')"
    />
    <AppInput
      :model-value="modelValue.dni"
      label="DNI"
      placeholder="12345678"
      inputmode="numeric"
      hint="Sin puntos ni espacios"
      :error="errors.dni ?? props.dniError"
      :maxlength="8"
      autocomplete="off"
      required
      @update:model-value="update('dni', $event)"
      @blur="onDniBlur"
    />
    <AppInput
      :model-value="modelValue.phone"
      label="Teléfono"
      placeholder="+54 9 11 1234-5678"
      type="tel"
      hint="Con código de área"
      :error="errors.phone"
      :maxlength="20"
      autocomplete="tel"
      @update:model-value="update('phone', $event)"
      @blur="touch('phone')"
    />
    <AppInput
      :model-value="modelValue.email"
      label="Email"
      type="email"
      placeholder="tu@email.com"
      :error="errors.email ?? emailError"
      :maxlength="LIMITS.email"
      autocomplete="email"
      required
      @update:model-value="update('email', $event)"
      @blur="onEmailBlur"
    />
    <AppInput
      :model-value="modelValue.password"
      label="Contraseña"
      type="password"
      placeholder="Mínimo 8 caracteres"
      hint="Al menos 8 caracteres, con letras y números"
      :error="errors.password"
      :maxlength="LIMITS.passwordMax"
      autocomplete="new-password"
      required
      @update:model-value="update('password', $event)"
      @blur="touch('password')"
    />
    <AppInput
      :model-value="modelValue.password_confirm"
      label="Repetir contraseña"
      type="password"
      placeholder="••••••••"
      :error="errors.password_confirm"
      :maxlength="LIMITS.passwordMax"
      autocomplete="new-password"
      required
      @update:model-value="update('password_confirm', $event)"
      @blur="touch('password_confirm')"
    />
  </div>
</template>
