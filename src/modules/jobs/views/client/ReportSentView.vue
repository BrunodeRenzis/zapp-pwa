<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandDots from '@/shared/components/BrandDots.vue'
import AppIcon from '@/shared/components/AppIcon.vue'

const route = useRoute()
const router = useRouter()
const jobId = computed(() => (typeof route.query.trabajo === 'string' ? route.query.trabajo : null))
</script>

<template>
  <div class="relative isolate min-h-full flex flex-col items-center justify-center px-8 py-10 text-center">
    <BrandDots position="bottom" />

    <div class="w-24 h-24 rounded-full bg-azul-acero flex items-center justify-center mb-6 shadow-[0_6px_20px_rgba(55,91,139,0.3)]">
      <AppIcon name="check-grueso" :size="44" class="text-white" />
    </div>

    <h1 class="text-xl font-bold text-dark mb-2">Denuncia enviada exitosamente</h1>
    <p class="text-sm text-azul-medio leading-relaxed max-w-xs mb-6">
      El equipo de Zapp la va a revisar y, mientras tanto, el pago queda retenido. Te avisamos cuando la resolvamos. Podés seguir el estado en el detalle del trabajo o en Perfil → Mis denuncias.
    </p>

    <button
      v-if="jobId"
      class="w-full max-w-xs bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]"
      @click="router.replace(`/client/jobs/${jobId}`)"
    >
      Ver el trabajo
    </button>
    <button
      class="w-full max-w-xs font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]"
      :class="jobId ? 'mt-3 bg-white border border-azul-medio/25 text-dark hover:bg-azul-acero/5' : 'bg-azul-acero hover:bg-azul-acero-dark text-white'"
      @click="router.replace('/client/in-progress')"
    >
      Volver a inicio
    </button>
  </div>
</template>
