<script setup lang="ts">
import type { UserRole } from '@/types/database'
import AppIcon from '@/shared/components/AppIcon.vue'

defineProps<{ modelValue: UserRole | null }>()
defineEmits<{ 'update:modelValue': [role: UserRole] }>()
</script>

<template>
  <div>
    <h1 class="text-xl font-bold text-dark text-center mb-1">¿Cómo vas a usar Zapp?</h1>
    <p class="text-sm text-azul-medio text-center mb-6">Elegí el tipo de cuenta que necesitás</p>

    <div class="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Tipo de cuenta">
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
        <AppIcon name="home-fino" :size="30" />
        <span class="block text-center">
          <span class="block font-bold text-sm">Cliente</span>
          <span class="block text-[11px] mt-0.5" :class="modelValue === 'client' ? 'text-white/70' : 'text-azul-medio'">
            Necesito contratar un servicio
          </span>
        </span>
      </button>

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
        <AppIcon name="wrench-fino" :size="30" />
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
