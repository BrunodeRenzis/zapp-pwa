<script setup lang="ts">
import type { UserRole } from '@/types/database'

defineProps<{ modelValue: UserRole | null }>()
defineEmits<{ 'update:modelValue': [role: UserRole] }>()
</script>

<template>
  <div>
    <h2 class="text-xl font-bold text-dark mb-1">¿Cómo vas a usar Zapp?</h2>
    <p class="text-sm text-azul-gris mb-6">Elegí el tipo de cuenta que necesitás</p>

    <div class="grid grid-cols-2 gap-3">
      <button
        type="button"
        :class="[
          'flex flex-col items-center gap-3 p-5 rounded-xl border-2 transition-all',
          modelValue === 'client'
            ? 'border-amarillo bg-yellow-50 shadow-sm'
            : 'border-azul-gris/20 bg-white hover:border-amarillo/50'
        ]"
        @click="$emit('update:modelValue', 'client')"
      >
        <span class="text-4xl">🏠</span>
        <div class="text-center">
          <p class="font-semibold text-dark">Cliente</p>
          <p class="text-xs text-azul-gris mt-0.5">Necesito contratar un servicio</p>
        </div>
      </button>

      <button
        type="button"
        :class="[
          'flex flex-col items-center gap-3 p-5 rounded-xl border-2 transition-all',
          modelValue === 'professional'
            ? 'border-terracota bg-orange-50 shadow-sm'
            : 'border-azul-gris/20 bg-white hover:border-terracota/50'
        ]"
        @click="$emit('update:modelValue', 'professional')"
      >
        <span class="text-4xl">🔧</span>
        <div class="text-center">
          <p class="font-semibold text-dark">Profesional</p>
          <p class="text-xs text-azul-gris mt-0.5">Ofrezco mis servicios</p>
        </div>
      </button>
    </div>
  </div>
</template>
