<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'

const auth = useAuthStore()
const visible = computed(() => auth.profile?.has_ads === true)
</script>

<template>
  <!-- Reemplazar el contenido de este div con el código de Google AdSense -->
  <div v-if="visible" class="w-full bg-azul-medio/8 border border-azul-medio/15 rounded-xl flex items-center justify-center py-5 text-azul-medio/50 text-xs">
    Publicidad
  </div>
</template>
