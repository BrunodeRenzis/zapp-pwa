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
// Descuento por invitación disponible (se aplica solo en el servidor al crear la preferencia)
const benefit = ref<UserBenefit | null>(null)

onMounted(async () => {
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
// Comisión de este trabajo (menor si el profesional es Premium): el descuento
// sale de ahí, así que nunca la supera
const jobCommission = computed(() => {
  if (!quote.value) return 0
  const pct = pro.value?.is_premium ? rates.value.premium : rates.value.base
  return Math.round(quote.value.amount * pct) / 100
})
const discount = computed(() =>
  benefit.value && quote.value ? clientDiscountFor(quote.value.amount, benefit.value, jobCommission.value) : 0
)

// Crea la preferencia en el servidor y redirige a MercadoPago. El trabajo
// arranca cuando mp-webhook confirma el pago (ya no se inicia desde acá).
async function pay() {
  if (!job.value || !quote.value || paying.value) return
  paying.value = true
  try {
    // Navegador: salimos hacia MercadoPago. App nativa: se abre aparte y acá volvemos al cerrarlo.
    const outcome = await openCheckout(await startJobCheckout(job.value.id, quote.value.id))
    if (outcome === 'closed') {
      await onCheckoutClosed()
      paying.value = false
    }
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al iniciar el pago')
    paying.value = false // en éxito no reseteamos porque ya navegamos afuera
  }
}

// App nativa: el usuario cerró la pestaña de MercadoPago sin pasar por un link de
// retorno. Si el webhook ya confirmó el pago vamos a la pantalla de resultado.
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

    <div v-else-if="job && quote" class="flex-1 min-h-0 overflow-y-auto px-4 py-5">
      <!-- Resumen -->
      <div class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] mb-5">
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Trabajo</span>
          <span class="font-medium text-dark text-right">{{ job.title }}</span>
        </div>
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Profesional</span>
          <span class="font-medium text-dark text-right">{{ pro?.full_name }}</span>
        </div>
        <!-- Beneficio por invitación: el monto final lo calcula el servidor con la misma fórmula -->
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

      <!-- Método de pago: lo elige el cliente dentro de MercadoPago -->
      <h2 class="text-base font-bold text-dark mb-3">Método de pago</h2>
      <div class="flex items-center gap-3 px-4 py-3 rounded-2xl border border-azul-acero bg-white">
        <span class="w-10 h-10 rounded-lg bg-azul-acero/10 flex items-center justify-center text-azul-acero shrink-0">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h20v14H2z M2 10h20" /></svg>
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

    <!-- CTA -->
    <div v-if="!loading" class="shrink-0 px-4 py-4 bg-crema border-t border-azul-medio/10">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        :disabled="paying"
        @click="pay"
      >
        <svg v-if="paying" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        {{ paying ? 'Redirigiendo a MercadoPago…' : 'Continuar con MercadoPago' }}
      </button>
    </div>
  </div>
</template>
