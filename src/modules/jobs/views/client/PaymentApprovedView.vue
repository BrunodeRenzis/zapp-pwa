<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency, formatDate } from '@/shared/utils/formatters'
import { getLatestJobPayment } from '@/modules/jobs/services/jobPayments'
import type { JobPayment } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import BrandDots from '@/shared/components/BrandDots.vue'

// Retorno de MercadoPago (back_urls). La ruta define el resultado.
const props = withDefaults(
  defineProps<{ id: string; quoteId: string; outcome?: 'success' | 'pending' | 'failure' }>(),
  { outcome: 'success' }
)
const router = useRouter()
const jobsStore = useJobsStore()
const toast = useToast()

const loading = ref(true)
const payment = ref<JobPayment | null>(null)

// Lo confirma el webhook: 'approved' = en garantía ('released' si ya se liberó)
const confirmed = computed(() =>
  payment.value?.status === 'approved' || payment.value?.status === 'released'
)

const PAYMENT_TYPES: Record<string, string> = {
  account_money: 'Dinero en cuenta',
  credit_card: 'Tarjeta de crédito',
  debit_card: 'Tarjeta de débito',
  prepaid_card: 'Tarjeta prepaga',
  ticket: 'Efectivo'
}

const job = computed(() => jobsStore.currentJob)
const quote = computed(() => job.value?.quotes?.find(q => q.id === props.quoteId))
const proName = computed(() => (quote.value as any)?.professional?.full_name ?? 'el profesional')
const methodLabel = computed(() => PAYMENT_TYPES[payment.value?.mp_payment_type ?? ''] ?? 'MercadoPago')

// El webhook puede tardar unos segundos: consultamos el pago varias veces.
async function waitForWebhook() {
  for (let i = 0; i < 6; i++) {
    payment.value = await getLatestJobPayment(props.id)
    if (confirmed.value) return
    await new Promise(r => setTimeout(r, 1500))
  }
}

onMounted(async () => {
  try {
    await jobsStore.fetchJob(props.id)
    if (props.outcome === 'success') await waitForWebhook()
  } catch {
    toast.error('No pudimos consultar el estado del pago.')
  } finally {
    loading.value = false
  }
})

async function recheck() {
  loading.value = true
  try {
    payment.value = await getLatestJobPayment(props.id)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-full flex flex-col">
    <!-- Esperando la confirmación del webhook -->
    <div v-if="loading" class="flex-1 flex flex-col items-center justify-center">
      <AppSpinner />
      <p v-if="outcome === 'success'" class="mt-4 text-sm text-azul-medio">Confirmando tu pago…</p>
    </div>

    <!-- Pago aprobado y confirmado por el webhook -->
    <div v-else-if="outcome === 'success' && confirmed && payment" class="relative isolate flex-1 flex flex-col items-center justify-center px-6 py-8 text-center">
      <BrandDots />

      <div class="w-24 h-24 rounded-full bg-azul-acero flex items-center justify-center mb-5 shadow-[0_6px_20px_rgba(55,91,139,0.3)]">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
      </div>
      <h1 class="text-2xl font-bold text-dark mb-5">¡Pago aprobado!</h1>

      <!-- Comprobante -->
      <div class="w-full max-w-sm bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] mb-4 text-left">
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">N.º de operación</span>
          <span class="font-medium text-dark">#{{ payment.mp_payment_id }}</span>
        </div>
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Método</span>
          <span class="font-medium text-dark">{{ methodLabel }}</span>
        </div>
        <div v-if="payment.approved_at" class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Fecha</span>
          <span class="font-medium text-dark">{{ formatDate(payment.approved_at, "d MMM yyyy · HH:mm") }}</span>
        </div>
        <div v-if="Number(payment.discount_amount) > 0" class="flex justify-between text-sm py-1">
          <span class="inline-flex items-center gap-1.5 text-green-700"><AppIcon name="gift" :size="14" />Descuento por invitación</span>
          <span class="font-medium text-green-700">−{{ formatCurrency(payment.discount_amount) }}</span>
        </div>
        <div class="flex justify-between items-center border-t border-azul-medio/10 mt-2 pt-3">
          <span class="font-bold text-dark">Total</span>
          <span class="text-lg font-bold text-azul-acero">{{ formatCurrency(payment.amount_paid) }}</span>
        </div>
      </div>
      <p class="w-full max-w-sm flex gap-1.5 text-left text-xs text-azul-medio mb-6 leading-relaxed">
        <AppIcon name="lock" :size="14" class="mt-0.5" />
        <span>El monto queda retenido en garantía y se libera a {{ proName.split(' ')[0] }} cuando confirmes que el trabajo está terminado.</span>
      </p>

      <!-- Acciones -->
      <div class="w-full max-w-sm flex flex-col gap-3">
        <button
          class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          @click="router.replace(`/client/chat?job=${id}`)"
        >
          <AppIcon name="message" :size="18" />
          Ir al chat con {{ proName.split(' ')[0] }}
        </button>
        <button
          class="w-full bg-white border border-azul-medio/25 text-dark font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]"
          @click="router.replace('/client/jobs')"
        >
          Volver al inicio
        </button>
        <button
          class="w-full border border-azul-acero text-azul-acero font-semibold py-3 rounded-button transition-colors active:scale-[0.99] hover:bg-azul-acero/5"
          @click="toast.info('El comprobante descargable estará disponible próximamente.')"
        >
          Ver mi comprobante
        </button>
      </div>
    </div>

    <!-- Volvió como aprobado, pero el webhook todavía no lo confirmó -->
    <div v-else-if="outcome === 'success'" class="relative isolate flex-1 flex flex-col items-center justify-center px-6 py-8 text-center">
      <BrandDots position="bottom" />

      <div class="w-24 h-24 rounded-full bg-amarillo/20 flex items-center justify-center mb-5 text-amber-700"><AppIcon name="hourglass" :size="40" /></div>
      <h1 class="text-2xl font-bold text-dark mb-2">Pago recibido</h1>
      <p class="text-sm text-azul-medio mb-6 max-w-sm">Estamos acreditando tu pago. Puede demorar unos segundos; cuando se confirme, el trabajo arranca y se abre el chat.</p>
      <div class="w-full max-w-sm flex flex-col gap-3">
        <button class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="recheck">
          Actualizar
        </button>
        <button class="w-full bg-white border border-azul-medio/25 text-dark font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="router.replace(`/client/jobs/${id}`)">
          Ver el trabajo
        </button>
      </div>
    </div>

    <!-- Pago pendiente -->
    <div v-else-if="outcome === 'pending'" class="relative isolate flex-1 flex flex-col items-center justify-center px-6 py-8 text-center">
      <BrandDots position="bottom" />

      <div class="w-24 h-24 rounded-full bg-amarillo/20 flex items-center justify-center mb-5 text-amber-700"><AppIcon name="hourglass" :size="40" /></div>
      <h1 class="text-2xl font-bold text-dark mb-2">Pago pendiente</h1>
      <p class="text-sm text-azul-medio mb-6 max-w-sm">MercadoPago está procesando tu pago. Cuando se acredite, el trabajo arranca automáticamente y se abre el chat con el profesional.</p>
      <button class="w-full max-w-sm bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="router.replace(`/client/jobs/${id}`)">
        Volver al trabajo
      </button>
    </div>

    <!-- Pago rechazado / no completado -->
    <div v-else class="relative isolate flex-1 flex flex-col items-center justify-center px-6 py-8 text-center">
      <BrandDots position="bottom" />

      <div class="w-24 h-24 rounded-full bg-red-500/10 flex items-center justify-center mb-5 text-red-500"><AppIcon name="x" :size="40" class="stroke-[2.5]" /></div>
      <h1 class="text-2xl font-bold text-dark mb-2">El pago no se completó</h1>
      <p class="text-sm text-azul-medio mb-6 max-w-sm">No se realizó ningún cargo. Podés intentarlo nuevamente.</p>
      <div class="w-full max-w-sm flex flex-col gap-3">
        <button class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="router.replace(`/client/jobs/${id}/pay/${quoteId}`)">
          Reintentar el pago
        </button>
        <button class="w-full bg-white border border-azul-medio/25 text-dark font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99]" @click="router.replace(`/client/jobs/${id}`)">
          Volver al trabajo
        </button>
      </div>
    </div>
  </div>
</template>
