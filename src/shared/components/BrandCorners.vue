<script setup lang="ts">
// Esquinas de la marca (manual): una L terracota arriba a la izquierda y una azul abajo a la derecha.
// Van montadas sobre el borde del contenedor, que tiene que ser relative, sin redondear y con borde de 1,5 px
// (border-[1.5px]): así la L sigue la misma línea que el borde. En la app marcan "acá va una foto".
const ESQUINA = 'M0.75 30V0.75H30'
</script>

<template>
  <svg
    class="absolute -top-[1.5px] -left-[1.5px] overflow-visible pointer-events-none"
    width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true"
  >
    <path :d="ESQUINA" class="stroke-terracota" stroke-opacity="0.9" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
  <svg
    class="absolute -bottom-[1.5px] -right-[1.5px] rotate-180 overflow-visible pointer-events-none"
    width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true"
  >
    <path :d="ESQUINA" class="stroke-azul-acero" stroke-opacity="0.9" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>
