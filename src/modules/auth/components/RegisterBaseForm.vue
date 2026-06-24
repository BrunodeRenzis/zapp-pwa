<script setup lang="ts">
import type { RegisterBaseForm } from '@/modules/auth/types'
import AppInput from '@/shared/components/AppInput.vue'

const props = defineProps<{ modelValue: RegisterBaseForm }>()
const emit = defineEmits<{ 'update:modelValue': [v: RegisterBaseForm] }>()

function update(field: keyof RegisterBaseForm, value: string) {
  emit('update:modelValue', { ...props.modelValue, [field]: value })
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h2 class="text-xl font-bold text-dark text-center">Ingresá tus datos</h2>

    <AppInput
      :model-value="modelValue.full_name"
      label="Nombre completo"
      placeholder="Juan Pérez"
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
      @update:model-value="update('phone', $event)"
    />
    <AppInput
      :model-value="modelValue.email"
      label="Email"
      type="email"
      placeholder="tu@email.com"
      required
      @update:model-value="update('email', $event)"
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
