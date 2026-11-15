<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { formatDate } from '@/shared/utils/formatters'
import { isSubscriptionPaymentApplied } from '@/modules/plans/services/premium'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import BrandDots from '@/shared/components/BrandDots.vue'

const props = defineProps<{ outcome: 'success' | 'pending' | 'failure' }>()

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const toast = useToast()

const processing = ref(props.outcome === 'success')
const stillConfirming = ref(false)

const paymentId = typeof route.query.payment_id === 'string' ? route.query.payment_id : null
const endsAt = computed(() => auth.subscription?.ends_at ?? null)

async function isConfirmed(): Promise<boolean> {
  if (paymentId) return isSubscriptionPaymentApplied(paymentId)
  await Promise.all([auth.fetchProfile(), auth.fetchPlan()])
  return auth.isPremium
}

async function onConfirmed() {
  await Promise.all([auth.fetchProfile(), auth.fetchPlan()])
  processing.value = false
  stillConfirming.value = false
  toast.success('¡Listo! Tu plan Premium está activo')
}

onMounted(async () => {
  if (props.outcome !== 'success') return
  const maxTries = 6
  const delayMs = 1500
  for (let i = 0; i < maxTries; i++) {
    if (await isConfirmed()) return onConfirmed()
    await new Promise((r) => setTimeout(r, delayMs))
  }
  processing.value = false
  stillConfirming.value = true
})

async function recheck() {
  processing.value = true
  if (await isConfirmed()) return onConfirmed()
  processing.value = false
}

function goToPlans() {
  router.push(auth.isProfessional ? '/professional/plans' : '/client/plans')
}
function goToDashboard() {
  router.push(auth.dashboardRoute)
}
</script>

<template>
  <div class="relative isolate min-h-full flex flex-col items-center justify-center px-6 py-8 text-center">
    <template v-if="processing">
      <AppSpinner />
      <h1 class="mt-4 font-sans text-sm text-azul-medio">Confirmando tu pago…</h1>
    </template>

    <template v-else-if="outcome === 'success' && stillConfirming">
      <BrandDots position="bottom" />

      <div class="w-24 h-24 rounded-full bg-amarillo/20 flex items-center justify-center mb-5 text-amber-700"><AppIcon name="hourglass" :size="40" /></div>
      <h1 class="text-2xl font-bold text-dark mb-2">Pago recibido</h1>
      <p class="text-sm text-azul-medio mb-6 max-w-sm">Estamos acreditando tu pago. Puede demorar unos segundos.</p>
      <button class="w-full max-w-sm bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="recheck">
        Actualizar
      </button>
    </template>

    <template v-else-if="outcome === 'success'">
      <BrandDots />

      <div class="w-24 h-24 rounded-full bg-azul-acero flex items-center justify-center mb-5 shadow-[0_6px_20px_rgba(55,91,139,0.3)] text-white">
        <AppIcon name="check" :size="44" class="stroke-[2.5]" />
      </div>
      <h1 class="text-2xl font-bold text-dark mb-2">¡Pago aprobado!</h1>
      <p class="text-sm text-azul-medio mb-6 max-w-sm">
        Tu plan <strong>Premium</strong> está activo<template v-if="endsAt"> hasta el <strong>{{ formatDate(endsAt) }}</strong></template>.
        Disfrutá de todos los beneficios.
      </p>
      <button class="w-full max-w-sm bg-amarillo hover:bg-amarillo-dark text-dark font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="goToDashboard">
        Ir a mi panel
      </button>
    </template>

    <template v-else-if="outcome === 'pending'">
      <BrandDots position="bottom" />

      <div class="w-24 h-24 rounded-full bg-amarillo/20 flex items-center justify-center mb-5 text-amber-700"><AppIcon name="hourglass" :size="40" /></div>
      <h1 class="text-2xl font-bold text-dark mb-2">Pago pendiente</h1>
      <p class="text-sm text-azul-medio mb-6 max-w-sm">MercadoPago está procesando tu pago. Cuando se acredite, tu Premium se activa automáticamente.</p>
      <button class="w-full max-w-sm bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="goToPlans">
        Volver a planes
      </button>
    </template>

    <template v-else>
      <BrandDots position="bottom" />

      <div class="w-24 h-24 rounded-full bg-red-500/10 flex items-center justify-center mb-5 text-red-500"><AppIcon name="x" :size="40" class="stroke-[2.5]" /></div>
      <h1 class="text-2xl font-bold text-dark mb-2">El pago no se completó</h1>
      <p class="text-sm text-azul-medio mb-6 max-w-sm">No se realizó ningún cargo. Podés intentarlo nuevamente cuando quieras.</p>
      <button class="w-full max-w-sm bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="goToPlans">
        Reintentar
      </button>
    </template>
  </div>
</template>
