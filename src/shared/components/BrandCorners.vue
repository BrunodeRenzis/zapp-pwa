<script setup lang="ts">
import esquinaTerracota from '@/assets/marca/esquina-terracota.svg'
import esquinaAzul from '@/assets/marca/esquina-azul.svg'
</script>

<template>
  <img :src="esquinaTerracota" alt="" width="34" height="34" class="absolute -top-[3.5px] -left-[3.5px] max-w-none pointer-events-none" />
  <img :src="esquinaAzul" alt="" width="34" height="34" class="absolute -bottom-[3.5px] -right-[3.5px] max-w-none rotate-180 pointer-events-none" />
</template>
