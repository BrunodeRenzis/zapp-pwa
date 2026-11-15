<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { useRoute } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { getReceiptPayment } from '@/modules/jobs/services/jobPayments'
import { paymentMethodLabel, receiptNumber } from '@/modules/jobs/utils/payments'
import { formatCurrency, formatDate } from '@/shared/utils/formatters'
import { TONE_SOFT, type Tone } from '@/shared/utils/tones'
import type { JobPayment } from '@/types/database'
import logo from '@/assets/logo.svg'

const props = defineProps<{ id: string }>()

const route = useRoute()
const jobsStore = useJobsStore()

const loading = ref(true)
const payment = ref<JobPayment | null>(null)

const isPro = computed(() => route.path.startsWith('/professional'))
const base = computed(() => (isPro.value ? '/professional' : '/client'))
const job = computed(() => jobsStore.currentJob)
const number = computed(() => (payment.value ? receiptNumber(payment.value.id) : ''))
const proName = computed(() => job.value?.quotes?.find(q => q.id === payment.value?.quote_id)?.professional?.full_name ?? 'Profesional')
const clientName = computed(() => job.value?.client?.full_name ?? 'Cliente')
const feePercent = computed(() => {
  const p = payment.value
  if (!p || !Number(p.amount)) return 0
  return Math.round((Number(p.platform_fee) / Number(p.amount)) * 100)
})

const DATE = "d MMM yyyy · HH:mm"
const status = computed<{ label: string; tone: Tone; detail: string }>(() => {
  const p = payment.value
  if (!p) return { label: '', tone: 'neutral', detail: '' }
  if (p.status === 'released') {
    const when = p.released_at ? ` el ${formatDate(p.released_at, 'd MMM yyyy')}` : ''
    return isPro.value
      ? { label: 'Cobrado', tone: 'verde', detail: `Disponible en Mis ganancias desde${when || ' que el cliente confirmó'}.` }
      : { label: 'Pagado al profesional', tone: 'verde', detail: `Confirmaste el trabajo y liberamos el pago${when}.` }
  }
  if (p.status === 'refunded') {
    const when = p.refunded_at ? ` el ${formatDate(p.refunded_at, 'd MMM yyyy')}` : ''
    return { label: 'Reembolsado', tone: 'neutral', detail: `El trabajo se canceló y el pago se devolvió${when}.` }
  }
  return isPro.value
    ? { label: 'En garantía', tone: 'amarillo', detail: 'Se libera cuando el cliente confirme que el trabajo terminó.' }
    : { label: 'En garantía', tone: 'amarillo', detail: 'Se libera al profesional cuando confirmes que el trabajo terminó.' }
})

onMounted(async () => {
  try {
    const [p] = await Promise.all([getReceiptPayment(props.id), jobsStore.fetchJob(props.id)])
    payment.value = p
  } catch (err) {
    console.error('No se pudo cargar el comprobante:', err)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="min-h-full flex flex-col">
    <AppSubHeader title="Comprobante" title-tag="p" :fallback="`${base}/jobs/${id}`" />

    <div v-if="loading" class="flex-1 flex items-center justify-center py-16">
      <AppSpinner />
    </div>

    <AppEmptyState
      v-else-if="!payment || !job"
      class="m-4 bg-white rounded-xl shadow-sm border border-azul-gris/10"
      icon="clipboard-list"
      title="No encontramos el pago de este trabajo"
      text="El comprobante aparece cuando el pago está confirmado."
    />

    <div v-else class="px-4 py-5 flex flex-col gap-4">
      <article
        class="bg-white rounded-2xl border border-azul-medio/10 shadow-[0_1px_3px_rgba(30,42,53,0.06)] px-5"
        aria-labelledby="titulo-comprobante"
      >
        <div class="flex items-start justify-between gap-3 py-5 border-b border-dashed border-azul-medio/25">
          <div class="flex items-center gap-2">
            <img :src="logo" alt="" width="26" height="30" />
            <span class="font-display text-xl font-bold text-azul-acero">Zapp</span>
          </div>
          <div class="text-right">
            <h1 id="titulo-comprobante" class="font-sans text-sm font-bold text-dark">Comprobante de pago</h1>
            <p class="text-xs text-azul-medio mt-0.5">N.º {{ number }}</p>
          </div>
        </div>

        <div class="py-5 text-center border-b border-dashed border-azul-medio/25">
          <p class="text-xs text-azul-medio">{{ isPro ? 'Cobrás por este trabajo' : 'Total pagado' }}</p>
          <p class="text-3xl font-bold text-azul-acero mt-1">{{ formatCurrency(isPro ? payment.professional_net : payment.amount_paid) }}</p>
          <span class="inline-flex mt-3 text-xs font-semibold px-2.5 py-1 rounded-full" :class="TONE_SOFT[status.tone]">{{ status.label }}</span>
          <p class="text-xs text-azul-medio mt-2 leading-relaxed">{{ status.detail }}</p>
        </div>

        <section class="py-4 border-b border-dashed border-azul-medio/25" aria-labelledby="comprobante-trabajo">
          <h2 id="comprobante-trabajo" class="text-sm font-semibold text-azul-acero mb-2">Trabajo</h2>
          <dl class="flex flex-col gap-1.5 text-sm">
            <div class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Trabajo</dt><dd class="font-medium text-dark text-right">{{ job.title }}</dd></div>
            <div v-if="job.category" class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Rubro</dt><dd class="font-medium text-dark text-right">{{ job.category.name }}</dd></div>
            <div v-if="job.city" class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Lugar</dt><dd class="font-medium text-dark text-right">{{ job.city }}</dd></div>
            <div class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Cliente</dt><dd class="font-medium text-dark text-right">{{ clientName }}</dd></div>
            <div class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Profesional</dt><dd class="font-medium text-dark text-right">{{ proName }}</dd></div>
          </dl>
        </section>

        <section class="py-4 border-b border-dashed border-azul-medio/25" aria-labelledby="comprobante-pago">
          <h2 id="comprobante-pago" class="text-sm font-semibold text-azul-acero mb-2">Pago</h2>
          <dl class="flex flex-col gap-1.5 text-sm">
            <div class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Medio</dt><dd class="font-medium text-dark text-right">{{ paymentMethodLabel(payment.mp_payment_type) }}</dd></div>
            <div v-if="payment.mp_payment_id" class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Operación de MercadoPago</dt><dd class="font-medium text-dark text-right">#{{ payment.mp_payment_id }}</dd></div>
            <div class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Fecha del pago</dt><dd class="font-medium text-dark text-right">{{ formatDate(payment.approved_at ?? payment.created_at, DATE) }}</dd></div>
            <div v-if="payment.released_at" class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Liberado</dt><dd class="font-medium text-dark text-right">{{ formatDate(payment.released_at, DATE) }}</dd></div>
            <div v-if="payment.refunded_at" class="flex justify-between gap-4"><dt class="text-azul-medio shrink-0">Reembolsado</dt><dd class="font-medium text-dark text-right">{{ formatDate(payment.refunded_at, DATE) }}</dd></div>
          </dl>
        </section>

        <section class="py-4" aria-labelledby="comprobante-detalle">
          <h2 id="comprobante-detalle" class="text-sm font-semibold text-azul-acero mb-2">Detalle</h2>
          <dl class="flex flex-col gap-1.5 text-sm">
            <div class="flex justify-between gap-4"><dt class="text-azul-medio">Presupuesto aceptado</dt><dd class="font-medium text-dark">{{ formatCurrency(payment.amount) }}</dd></div>
            <template v-if="isPro">
              <div class="flex justify-between gap-4">
                <dt class="text-azul-medio">{{ payment.pro_benefit_id ? 'Comisión de Zapp (bonificada por invitación)' : `Comisión de Zapp (${feePercent} %)` }}</dt>
                <dd class="font-medium text-dark">−{{ formatCurrency(payment.platform_fee) }}</dd>
              </div>
              <div class="flex justify-between items-center gap-4 border-t border-azul-medio/15 mt-1.5 pt-2.5">
                <dt class="font-bold text-dark">Cobrás</dt>
                <dd class="text-lg font-bold text-azul-acero">{{ formatCurrency(payment.professional_net) }}</dd>
              </div>
            </template>
            <template v-else>
              <div v-if="Number(payment.discount_amount) > 0" class="flex justify-between gap-4">
                <dt class="inline-flex items-center gap-1.5 text-green-700"><AppIcon name="gift" :size="14" />Descuento por invitación</dt>
                <dd class="font-medium text-green-700">−{{ formatCurrency(payment.discount_amount) }}</dd>
              </div>
              <div class="flex justify-between items-center gap-4 border-t border-azul-medio/15 mt-1.5 pt-2.5">
                <dt class="font-bold text-dark">Total pagado</dt>
                <dd class="text-lg font-bold text-azul-acero">{{ formatCurrency(payment.amount_paid) }}</dd>
              </div>
            </template>
          </dl>
        </section>

        <p class="pb-5 text-[11px] text-azul-medio leading-relaxed">
          Comprobante de pago emitido por Zapp. No es válido como factura. El pago se procesó con MercadoPago.
        </p>
      </article>

      <RouterLink
        :to="`${base}/jobs/${id}`"
        class="w-full bg-white border border-azul-medio/25 text-dark font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] text-center"
      >
        Volver al trabajo
      </RouterLink>
    </div>
  </div>
</template>
