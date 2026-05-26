<script setup lang="ts">
withDefaults(defineProps<{ padding?: boolean }>(), { padding: true })
</script>

<template>
  <div :class="['bg-white rounded-xl shadow-sm border border-azul-gris/10', padding ? 'p-4' : '']">
    <slot />
  </div>
</template>
