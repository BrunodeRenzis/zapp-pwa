<script setup lang="ts">
import { ref } from 'vue'
import { RouterView } from 'vue-router'
import LoadingScreen from '@/shared/components/LoadingScreen.vue'

// Splash mínimo garantizado para que el logo no titile en cargas rápidas
const showSplash = ref(true)
setTimeout(() => { showSplash.value = false }, 900)
</script>

<template>
  <Transition name="splash-fade">
    <LoadingScreen v-if="showSplash" label />
  </Transition>
  <RouterView />
</template>

<style>
.splash-fade-leave-active { transition: opacity 0.4s ease; }
.splash-fade-leave-to { opacity: 0; }
</style>
