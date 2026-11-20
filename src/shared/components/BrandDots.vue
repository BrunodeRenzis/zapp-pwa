<script setup lang="ts">
import puntos from '@/assets/marca/puntos-exito.svg'

withDefaults(defineProps<{ position?: 'top' | 'bottom' }>(), { position: 'top' })

</script>

<template>
  <div
    class="absolute inset-x-0 h-30 -z-10 pointer-events-none"
    :class="position === 'top' ? 'top-0' : 'bottom-0'"
    aria-hidden="true"
  >
    <img
      :src="puntos"
      alt=""
      width="130"
      height="120"
      class="absolute right-0 max-w-none"
      :class="position === 'top' ? 'top-0' : 'bottom-0 -scale-y-100'"
    />
    <img
      :src="puntos"
      alt=""
      width="130"
      height="120"
      class="absolute left-0 max-w-none"
      :class="position === 'top' ? 'top-0 -scale-x-100' : 'bottom-0 -scale-100'"
    />
  </div>
</template>
