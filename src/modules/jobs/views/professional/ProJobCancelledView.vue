<script setup lang="ts">
import { useRouter } from 'vue-router'
import BrandDots from '@/shared/components/BrandDots.vue'
import AppIcon from '@/shared/components/AppIcon.vue'

const router = useRouter()
</script>

<template>
  <div class="relative isolate min-h-full flex flex-col items-center justify-center px-8 py-10 text-center">
    <BrandDots position="bottom" />

    <div class="w-24 h-24 rounded-full bg-azul-acero flex items-center justify-center mb-6 shadow-[0_6px_20px_rgba(55,91,139,0.3)]">
      <AppIcon name="check-grueso" :size="44" class="text-white" />
    </div>

    <h1 class="text-xl font-bold text-dark mb-6">Trabajo cancelado exitosamente</h1>

    <button
      class="w-full max-w-xs bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]"
      @click="router.replace('/professional/quotes')"
    >
      Volver a presupuestos
    </button>
  </div>
</template>
