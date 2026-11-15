<script setup lang="ts">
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
