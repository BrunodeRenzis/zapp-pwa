<script setup lang="ts">
// Marca de Premium: rayo + texto. El rayo es el símbolo de Premium en toda la
// app (la estrella queda para las calificaciones). Se usa para avisar que una
// función es paga y para identificar a los usuarios Premium.
withDefaults(defineProps<{
  // Texto visible. Vacío = solo el rayo (para lugares chicos).
  label?: string
  // Lo que lee un lector de pantalla en lugar del texto visible.
  srText?: string
  // Sobre fondos amarillos: fondo oscuro y rayo amarillo, para que se vea.
  inverted?: boolean
}>(), {
  label: 'Premium',
  srText: 'Función Premium'
})
</script>

<template>
  <span
    class="inline-flex items-center justify-center gap-0.5 rounded-full font-bold leading-none shrink-0 select-none"
    :class="[
      inverted ? 'bg-dark text-amarillo' : 'bg-amarillo text-dark',
      label ? 'text-[10px] px-1.5 py-[3px]' : 'w-4 h-4'
    ]"
    :title="srText"
  >
    <svg aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
      <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
    </svg>
    <span v-if="label" aria-hidden="true">{{ label }}</span>
    <span class="sr-only">{{ srText }}</span>
  </span>
</template>
