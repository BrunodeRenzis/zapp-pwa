<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted } from 'vue'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency } from '@/shared/utils/formatters'
import { usePlatformFee } from '@/shared/composables/usePlatformFee'
import { useRouter } from 'vue-router'
import { openCheckout } from '@/lib/platform'
import { startJobCheckout, getLatestJobPayment } from '@/modules/jobs/services/jobPayments'
import { isPaymentSimulationEnabled, simulatePayment } from '@/lib/paymentSimulation'
import { getActiveBenefit, clientDiscountFor } from '@/modules/referrals/services/referrals'
import type { UserBenefit } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'

const props = defineProps<{ id: string; quoteId: string }>()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const router = useRouter()
const toast = useToast()
const { rates, loadFee } = usePlatformFee()

const loading = ref(true)
const paying = ref(false)
const benefit = ref<UserBenefit | null>(null)
const simulationEnabled = ref(false)
const simulating = ref(false)

onMounted(async () => {
  isPaymentSimulationEnabled().then((enabled) => { simulationEnabled.value = enabled }).catch(() => {})
  const loadBenefit = auth.user?.id
    ? getActiveBenefit(auth.user.id, 'client_discount').catch(() => null)
    : Promise.resolve(null)
  const [, active] = await Promise.all([jobsStore.fetchJob(props.id), loadBenefit, loadFee()])
  benefit.value = active
  loading.value = false
})

const job = computed(() => jobsStore.currentJob)
const quote = computed(() => job.value?.quotes?.find(q => q.id === props.quoteId))
const pro = computed(() => (quote.value as any)?.professional)
const jobCommission = computed(() => {
  if (!quote.value) return 0
  const pct = pro.value?.is_premium ? rates.value.premium : rates.value.base
  return Math.round(quote.value.amount * pct) / 100
})
const discount = computed(() =>
  benefit.value && quote.value ? clientDiscountFor(quote.value.amount, benefit.value, jobCommission.value) : 0
)

async function pay() {
  if (!job.value || !quote.value || paying.value) return
  paying.value = true
  try {
    const outcome = await openCheckout(await startJobCheckout(job.value.id, quote.value.id))
    if (outcome === 'closed') {
      await onCheckoutClosed()
      paying.value = false
    }
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al iniciar el pago')
    paying.value = false
  }
}

async function simulate() {
  if (!job.value || !quote.value || paying.value) return
  paying.value = true
  simulating.value = true
  try {
    await simulatePayment('create-job-preference', { job_id: job.value.id, quote_id: quote.value.id })
    router.push({ name: 'client-payment-approved', params: { id: props.id, quoteId: props.quoteId } })
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'No se pudo simular el pago.')
    paying.value = false
    simulating.value = false
  }
}

async function onCheckoutClosed() {
  for (let i = 0; i < 4; i++) {
    const payment = await getLatestJobPayment(props.id)
    if (payment?.status === 'approved' || payment?.status === 'released') {
      return router.push({ name: 'client-payment-approved', params: { id: props.id, quoteId: props.quoteId } })
    }
    await new Promise((r) => setTimeout(r, 1500))
  }
  toast.info('Si ya pagaste, el trabajo arranca en unos instantes.')
}
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title="Pagar presupuesto" :fallback="`/client/jobs/${id}`" />


    <AppSpinner v-if="loading" class="py-16" />

    <div v-else-if="job && quote" class="relative flex-1 min-h-0 overflow-y-auto px-4 py-5">
      <div class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] mb-5">
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Trabajo</span>
          <span class="font-medium text-dark text-right">{{ job.title }}</span>
        </div>
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Profesional</span>
          <span class="font-medium text-dark text-right">{{ pro?.full_name }}</span>
        </div>
        <template v-if="discount > 0">
          <div class="flex justify-between text-sm py-1 mt-2">
            <span class="text-azul-medio">Presupuesto</span>
            <span class="font-medium text-dark">{{ formatCurrency(quote.amount) }}</span>
          </div>
          <div class="flex justify-between text-sm py-1">
            <span class="inline-flex items-center gap-1.5 text-green-700"><AppIcon name="gift" :size="14" />Descuento por invitación</span>
            <span class="font-medium text-green-700">−{{ formatCurrency(discount) }}</span>
          </div>
        </template>
        <div class="flex justify-between items-center border-t border-azul-medio/10 mt-2 pt-3">
          <span class="font-bold text-dark">Total</span>
          <span class="text-xl font-bold text-azul-acero">{{ formatCurrency(quote.amount - discount) }}</span>
        </div>
      </div>

      <h2 class="text-base font-bold text-dark mb-3">Método de pago</h2>
      <div class="flex items-center gap-3 px-4 py-3 rounded-2xl border border-azul-acero bg-white">
        <span class="w-10 h-10 rounded-lg bg-azul-acero/10 flex items-center justify-center text-azul-acero shrink-0">
          <AppIcon name="card-fino" :size="22" />
        </span>
        <div class="flex-1 min-w-0">
          <p class="font-semibold text-dark text-sm">MercadoPago</p>
          <p class="text-xs text-azul-medio">Dinero en cuenta, tarjeta de crédito o débito</p>
        </div>
      </div>
      <p class="text-xs text-azul-medio mt-3 leading-relaxed">
        El monto queda retenido en garantía y se libera al profesional cuando confirmás que el trabajo está terminado.
      </p>
    </div>

    <div v-if="!loading" class="shrink-0 px-4 py-4 bg-crema border-t border-azul-medio/10">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        :disabled="paying"
        @click="pay"
      >
        <AppIcon v-if="paying && !simulating" name="spinner" :size="16" class="animate-spin" />
        {{ paying && !simulating ? 'Redirigiendo a MercadoPago…' : 'Continuar con MercadoPago' }}
      </button>
      <button
        v-if="simulationEnabled"
        class="mt-2 w-full text-sm font-semibold text-azul-medio py-2 hover:underline disabled:opacity-50 flex items-center justify-center gap-2"
        :disabled="paying"
        @click="simulate"
      >
        <AppIcon v-if="simulating" name="spinner" :size="14" class="animate-spin" />
        {{ simulating ? 'Simulando el pago…' : 'Simular pago aprobado (demo)' }}
      </button>
    </div>
  </div>
</template>
