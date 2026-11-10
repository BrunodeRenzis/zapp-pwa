<script setup lang="ts">
import type { UserRole } from '@/types/database'

defineProps<{ modelValue: UserRole | null }>()
defineEmits<{ 'update:modelValue': [role: UserRole] }>()
</script>

<template>
  <div>
    <h1 class="text-xl font-bold text-dark text-center mb-1">¿Cómo vas a usar Zapp?</h1>
    <p class="text-sm text-azul-medio text-center mb-6">Elegí el tipo de cuenta que necesitás</p>

    <div class="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Tipo de cuenta">
      <!-- Cliente -->
      <button
        type="button"
        role="radio"
        :aria-checked="modelValue === 'client'"
        :class="[
          'flex flex-col items-center gap-2.5 p-5 rounded-2xl border-2 transition-all',
          modelValue === 'client'
            ? 'bg-azul-acero border-azul-acero text-white shadow-md'
            : 'bg-white border-azul-medio/20 text-dark hover:border-azul-acero/50'
        ]"
        @click="$emit('update:modelValue', 'client')"
      >
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z" />
        </svg>
        <span class="block text-center">
          <span class="block font-bold text-sm">Cliente</span>
          <span class="block text-[11px] mt-0.5" :class="modelValue === 'client' ? 'text-white/70' : 'text-azul-medio'">
            Necesito contratar un servicio
          </span>
        </span>
      </button>

      <!-- Profesional -->
      <button
        type="button"
        role="radio"
        :aria-checked="modelValue === 'professional'"
        :class="[
          'flex flex-col items-center gap-2.5 p-5 rounded-2xl border-2 transition-all',
          modelValue === 'professional'
            ? 'bg-azul-acero border-azul-acero text-white shadow-md'
            : 'bg-white border-azul-medio/20 text-dark hover:border-terracota/50'
        ]"
        @click="$emit('update:modelValue', 'professional')"
      >
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-6 6a1.4 1.4 0 0 0 2 2l6-6a4 4 0 0 0 5.4-5.4l-2.3 2.3-2-2 2.3-2.3z" />
        </svg>
        <span class="block text-center">
          <span class="block font-bold text-sm">Profesional</span>
          <span class="block text-[11px] mt-0.5" :class="modelValue === 'professional' ? 'text-white/70' : 'text-azul-medio'">
            Ofrezco mis servicios
          </span>
        </span>
      </button>
    </div>
  </div>
</template>
