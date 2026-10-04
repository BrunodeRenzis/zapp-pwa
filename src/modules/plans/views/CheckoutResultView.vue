<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import AppSpinner from '@/shared/components/AppSpinner.vue'

// La ruta define el resultado (success/pending/failure) vía prop.
const props = defineProps<{ outcome: 'success' | 'pending' | 'failure' }>()

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const processing = ref(props.outcome === 'success')
// Pago aprobado en MP pero el webhook todavía no reflejó el premium.
const stillConfirming = ref(false)

onMounted(async () => {
  if (props.outcome !== 'success') return
  // El webhook (server-side) es la fuente de verdad: activa el premium al
  // confirmar el pago con MercadoPago. Acá solo ESPERAMOS a que se refleje,
  // refrescando el perfil unas cuantas veces (no activamos nada desde el cliente).
  const maxTries = 6
  const delayMs = 1500
  for (let i = 0; i < maxTries; i++) {
    await Promise.all([auth.fetchProfile(), auth.fetchPlan()])
    if (auth.isPremium) {
      processing.value = false
      toast.success('¡Listo! Tu plan Premium ya está activo 🎉')
      return
    }
    await new Promise((r) => setTimeout(r, delayMs))
  }
  // Si tras ~9s el webhook aún no acreditó, mostramos "en proceso".
  processing.value = false
  stillConfirming.value = true
})

async function recheck() {
  processing.value = true
  await Promise.all([auth.fetchProfile(), auth.fetchPlan()])
  processing.value = false
  if (auth.isPremium) {
    stillConfirming.value = false
    toast.success('¡Listo! Tu plan Premium ya está activo 🎉')
  }
}

function goToPlans() {
  router.push(auth.isProfessional ? '/professional/plans' : '/client/plans')
}
function goToDashboard() {
  router.push(auth.dashboardRoute)
}
</script>

<template>
  <div class="min-h-screen bg-crema flex items-center justify-center px-4">
    <div class="bg-white rounded-2xl border border-dark/10 shadow-sm max-w-sm w-full p-8 text-center">

      <!-- Esperando confirmación del webhook (solo en éxito) -->
      <template v-if="processing">
        <AppSpinner class="mx-auto" />
        <p class="mt-4 text-sm text-dark/60">Confirmando tu pago…</p>
      </template>

      <!-- Pago aprobado pero el webhook todavía no acreditó -->
      <template v-else-if="outcome === 'success' && stillConfirming">
        <div class="mx-auto w-16 h-16 rounded-full bg-amarillo/20 flex items-center justify-center text-3xl">⏳</div>
        <h1 class="mt-5 text-xl font-bold text-dark">Pago recibido</h1>
        <p class="mt-2 text-sm text-dark/60">Estamos acreditando tu pago. Puede demorar unos segundos.</p>
        <button class="mt-6 w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-bold py-3.5 rounded-xl transition-colors active:scale-[0.99]" @click="recheck">
          Actualizar
        </button>
      </template>

      <!-- Éxito (premium ya activo por el webhook) -->
      <template v-else-if="outcome === 'success'">
        <div class="mx-auto w-16 h-16 rounded-full bg-azul-acero/10 flex items-center justify-center text-3xl text-azul-acero">✓</div>
        <h1 class="mt-5 text-xl font-bold text-dark">¡Pago aprobado!</h1>
        <p class="mt-2 text-sm text-dark/60">Tu plan <strong>Premium</strong> ya está activo. Disfrutá de todos los beneficios.</p>
        <button class="mt-6 w-full bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3.5 rounded-xl transition-colors active:scale-[0.99]" @click="goToDashboard">
          Ir a mi panel
        </button>
      </template>

      <!-- Pendiente -->
      <template v-else-if="outcome === 'pending'">
        <div class="mx-auto w-16 h-16 rounded-full bg-amarillo/20 flex items-center justify-center text-3xl">⏳</div>
        <h1 class="mt-5 text-xl font-bold text-dark">Pago pendiente</h1>
        <p class="mt-2 text-sm text-dark/60">MercadoPago está procesando tu pago. Cuando se acredite, tu Premium se activa automáticamente.</p>
        <button class="mt-6 w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-bold py-3.5 rounded-xl transition-colors active:scale-[0.99]" @click="goToPlans">
          Volver a planes
        </button>
      </template>

      <!-- Fallo -->
      <template v-else>
        <div class="mx-auto w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center text-3xl text-red-500">✕</div>
        <h1 class="mt-5 text-xl font-bold text-dark">El pago no se completó</h1>
        <p class="mt-2 text-sm text-dark/60">No se realizó ningún cargo. Podés intentarlo nuevamente cuando quieras.</p>
        <button class="mt-6 w-full bg-terracota hover:bg-terracota-dark text-white font-bold py-3.5 rounded-xl transition-colors active:scale-[0.99]" @click="goToPlans">
          Reintentar
        </button>
      </template>

    </div>
  </div>
</template>
