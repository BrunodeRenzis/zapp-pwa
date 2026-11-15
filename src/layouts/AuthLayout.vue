<script setup lang="ts">
import logo from '@/assets/logo.svg'
import InstallAppBanner from '@/shared/components/InstallAppBanner.vue'
</script>

<template>
  <div class="h-dvh flex flex-col bg-crema w-full max-w-md mx-auto overflow-hidden">
    <header class="bg-azul-acero py-4 flex items-center justify-center shrink-0">
      <div class="flex items-center gap-2">
        <img :src="logo" width="27" height="31" alt="" />
        <span class="text-xl font-bold text-black tracking-tight font-display">Zapp</span>
      </div>
    </header>

    <InstallAppBanner />

    <main class="relative flex-1 min-h-0 overflow-y-auto flex items-start justify-center px-5 py-7">
      <div class="w-full max-w-sm">
        <RouterView />
      </div>
    </main>
  </div>
</template>
