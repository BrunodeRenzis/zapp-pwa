<script setup lang="ts">
import { ref } from 'vue'
import { RouterView } from 'vue-router'
import LoadingScreen from '@/shared/components/LoadingScreen.vue'
import PremiumGateModal from '@/shared/components/PremiumGateModal.vue'
import AppToast from '@/shared/components/AppToast.vue'

const showSplash = ref(true)
setTimeout(() => { showSplash.value = false }, 900)
</script>

<template>
  <Transition name="splash-fade">
    <LoadingScreen v-if="showSplash" label />
  </Transition>
  <RouterView />

  <!-- Globales: disponibles en TODAS las pantallas (con o sin layout) -->
  <AppToast />
  <PremiumGateModal />
</template>

<style>
.splash-fade-leave-active { transition: opacity 0.4s ease; }
.splash-fade-leave-to { opacity: 0; }
</style>
