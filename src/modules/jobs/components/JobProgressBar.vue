<script setup lang="ts">
import { STEPS } from '@/modules/jobs/utils/jobProgress'

// Avance del trabajo en 4 pasos, siempre visible (antes había que desplegarlo)
defineProps<{ step: number; label: string }>()
</script>

<template>
  <div>
    <div
      class="flex gap-1"
      role="progressbar"
      :aria-valuenow="step + 1"
      aria-valuemin="1"
      :aria-valuemax="STEPS.length"
      :aria-valuetext="`Paso ${step + 1} de ${STEPS.length}: ${label}`"
    >
      <span
        v-for="(_, i) in STEPS"
        :key="i"
        class="h-1 flex-1 rounded-full transition-colors"
        :class="i <= step ? 'bg-azul-acero' : 'bg-azul-medio/15'"
      />
    </div>
    <p class="text-[11px] text-azul-medio mt-1">Paso {{ step + 1 }} de {{ STEPS.length }} · {{ label }}</p>
  </div>
</template>
