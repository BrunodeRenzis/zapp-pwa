<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ title: string }>()

const titleId = useId()
</script>

<template>
  <section :aria-labelledby="titleId">
    <h2 :id="titleId" class="text-base font-bold text-azul-acero mb-2 px-1">
      {{ title }}
    </h2>
    <slot />
  </section>
</template>
