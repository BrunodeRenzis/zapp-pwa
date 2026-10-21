<script setup lang="ts">
import { useId } from 'vue'

// Sección con título chico arriba (mismo estilo que los rótulos de los
// formularios). La separación ENTRE secciones la da el contenedor de la vista
// (`flex flex-col gap-6`), no cada sección.
defineProps<{ title: string }>()

const titleId = useId()
</script>

<template>
  <section :aria-labelledby="titleId">
    <h2 :id="titleId" class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio mb-2 px-1">
      {{ title }}
    </h2>
    <slot />
  </section>
</template>
