<script setup lang="ts">
import { useRouter } from 'vue-router'
import BrandDots from '@/shared/components/BrandDots.vue'

const router = useRouter()
</script>

<template>
  <div class="relative isolate min-h-full flex flex-col items-center justify-center px-8 py-10 text-center">
    <BrandDots />

    <div class="w-24 h-24 rounded-full bg-azul-acero flex items-center justify-center mb-6 shadow-[0_6px_20px_rgba(55,91,139,0.3)]">
      <svg width="44" height="44" viewBox="0 0 24 24" fill="white" stroke="white" stroke-width="1" stroke-linejoin="round">
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14l-5-4.87 6.91-1.01L12 2z" />
      </svg>
    </div>

    <h1 class="text-2xl font-bold text-dark mb-2">¡Gracias por tu reseña!</h1>
    <p class="text-sm text-azul-medio leading-relaxed max-w-xs mb-8">
      Tu opinión ayuda a mantener la comunidad confiable.
      El trabajo aparecerá como "finalizado".
    </p>

    <button
      class="w-full max-w-sm bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]"
      @click="router.replace('/professional/quotes')"
    >
      Volver a inicio
    </button>
  </div>
</template>
