<script setup lang="ts">
import { computed } from 'vue'
import type { JobStatus } from '@/types/database'

// viewer: quién mira el trabajo (los textos cambian para el profesional)
const props = withDefaults(
  defineProps<{ status: JobStatus; viewer?: 'client' | 'professional' }>(),
  { viewer: 'client' }
)

const STEPS = ['Publicado', 'Presupuestos', 'En proceso', 'Finalizado']

const currentStep = computed(() => {
  switch (props.status) {
    case 'open': return 0
    case 'quoted': return 1
    case 'accepted':
    case 'in_progress': return 2
    case 'completed': return 3
    default: return 0
  }
})

const isPro = computed(() => props.viewer === 'professional')

const caption = computed(() => {
  switch (props.status) {
    case 'open': return isPro.value ? 'Abierto a presupuestos' : 'Esperando presupuestos...'
    case 'quoted': return isPro.value ? 'Recibiendo presupuestos' : 'Tenés presupuestos para revisar'
    case 'accepted': return isPro.value ? 'Presupuesto aceptado, esperando el pago del cliente' : 'Presupuesto aceptado, pendiente de pago'
    case 'in_progress': return 'Trabajo en proceso...'
    case 'completed': return 'Trabajo finalizado'
    case 'cancelled': return 'Trabajo cancelado'
    default: return ''
  }
})

const cancelled = computed(() => props.status === 'cancelled')
</script>

<template>
  <div>
    <div class="flex items-center">
      <template v-for="(_, i) in STEPS" :key="i">
        <span
          class="w-3 h-3 rounded-full shrink-0 transition-colors"
          :class="cancelled ? 'bg-red-300' : (currentStep >= i ? 'bg-azul-acero' : 'bg-[#B1B7BF]')"
        />
        <span
          v-if="i < STEPS.length - 1"
          class="flex-1 h-0.5 transition-colors"
          :class="cancelled ? 'bg-red-200' : (currentStep > i ? 'bg-azul-acero' : 'bg-[#B1B7BF]')"
        />
      </template>
    </div>
    <p class="text-xs mt-1.5" :class="cancelled ? 'text-red-500' : 'text-azul-medio'">{{ caption }}</p>
  </div>
</template>
