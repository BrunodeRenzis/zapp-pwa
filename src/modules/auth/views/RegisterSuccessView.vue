<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import confirmIcon from '@/assets/imgs/registro/confirm-registro.png'

const router = useRouter()
const auth = useAuthStore()

function goToApp() {
  if (auth.isAuthenticated) {
    router.replace(auth.dashboardRoute)
  } else {
    router.replace('/auth/login')
  }
}
</script>

<template>
  <div class="min-h-dvh bg-crema flex flex-col items-center justify-center px-8 text-center w-full max-w-md mx-auto">
    <img :src="confirmIcon" alt="Cuenta creada" class="w-28 h-28 object-contain mb-5" />

    <h1 class="text-xl font-bold text-dark mb-6">Cuenta creada con éxito</h1>

    <button
      class="w-full max-w-xs bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99]"
      @click="goToApp"
    >
      Ir a la app
    </button>
  </div>
</template>
