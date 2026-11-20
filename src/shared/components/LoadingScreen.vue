<script setup lang="ts">
import BrandPattern from './BrandPattern.vue'

import anillo from '@/assets/marca/carga-anillo.svg'
import arco from '@/assets/marca/carga-arco.svg'
import logo from '@/assets/logo.svg'
</script>

<template>
  <div class="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-azul-acero" role="status" aria-label="Cargando">
    <BrandPattern class="text-white opacity-[0.14]" />

    <div class="relative flex items-center justify-center w-46 h-46">
      <img :src="anillo" alt="" class="absolute inset-0 w-full h-full" />

      <img :src="arco" alt="" class="absolute inset-0 w-full h-full animate-spin [animation-duration:1.1s]" />

      <img :src="logo" alt="" width="68" height="78" class="relative" />
    </div>
  </div>
</template>
