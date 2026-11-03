<script setup lang="ts">
// Trama de puntos de la marca (manual): un grupo amarillo y gris en cada esquina, en espejo.
// Arriba en las pantallas de éxito; abajo (dados vuelta) en los demás resultados: pendiente, rechazado, cancelado, denuncia.
// El contenedor tiene que ser `relative isolate`: así los puntos quedan detrás del contenido.
withDefaults(defineProps<{ position?: 'top' | 'bottom' }>(), { position: 'top' })

const PUNTOS = [
  { x: 112, y: 18, r: 18, color: '#FEBD00' },
  { x: 78, y: 10, r: 7, color: '#FEBD00' },
  { x: 124, y: 58, r: 8, color: '#FEBD00' },
  { x: 60, y: 34, r: 5, color: '#FEBD00' },
  { x: 100, y: 74, r: 5, color: '#FEBD00' },
  { x: 88, y: 40, r: 10, color: '#545353' },
  { x: 123, y: 96, r: 5, color: '#545353' },
  { x: 44, y: 8, r: 4, color: '#545353' }
]
</script>

<template>
  <div
    class="absolute inset-x-0 h-30 -z-10 pointer-events-none"
    :class="position === 'top' ? 'top-0' : 'bottom-0'"
    aria-hidden="true"
  >
    <svg
      class="absolute right-0"
      :class="position === 'top' ? 'top-0' : 'bottom-0 -scale-y-100'"
      width="130" height="120" viewBox="0 0 130 120"
    >
      <circle v-for="(p, i) in PUNTOS" :key="i" :cx="p.x" :cy="p.y" :r="p.r" :fill="p.color" />
    </svg>
    <svg
      class="absolute left-0"
      :class="position === 'top' ? 'top-0 -scale-x-100' : 'bottom-0 -scale-100'"
      width="130" height="120" viewBox="0 0 130 120"
    >
      <circle v-for="(p, i) in PUNTOS" :key="i" :cx="p.x" :cy="p.y" :r="p.r" :fill="p.color" />
    </svg>
  </div>
</template>
