<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { urgencyLabel, formatCurrency, timeAgo, jobEstadoLabel, jobEstadoBadge, urgencyDotColor, urgencyTextColor, quotesCountLabel } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'
import SendQuoteModal from '@/modules/jobs/components/SendQuoteModal.vue'
import JobStatusStepper from '@/modules/jobs/components/JobStatusStepper.vue'
import CancelJobModal from '@/modules/jobs/components/CancelJobModal.vue'
import ReportJobModal from '@/modules/jobs/components/ReportJobModal.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const showQuoteModal = ref(false)
const showCancelModal = ref(false)
const showReportModal = ref(false)
// Presupuestos pendientes del trabajo, de todos los profesionales (los cuenta el servidor)
const quotesCount = ref(0)

onMounted(async () => {
  const loaded = await jobsStore.fetchJob(props.id)
  const me = auth.user?.id
  // Acceso permitido si: el trabajo está asignado a mí, es un trabajo público
  // abierto (sin asignar) para presupuestar, o ya le mandé un presupuesto
  // (lo puedo ver aunque lo hayan rechazado, para saber en qué quedó).
  const allowed = !!loaded && (
    loaded.selected_professional_id === me ||
    (!loaded.is_direct && loaded.selected_professional_id == null && ['open', 'quoted'].includes(loaded.status)) ||
    (loaded.quotes ?? []).some(q => q.professional_id === me)
  )
  if (!allowed) {
    toast.error('No tenés acceso a este trabajo.')
    router.replace('/professional/feed')
    return
  }
  quotesCount.value = (await jobsStore.quoteCounts([props.id]))[props.id] ?? 0
})

const job = computed(() => jobsStore.currentJob)
const myQuote = computed(() => job.value?.quotes?.find(q => q.professional_id === auth.user?.id))
const canQuote = computed(() => job.value?.status === 'open' || job.value?.status === 'quoted')
const isSelectedPro = computed(() => job.value?.selected_professional_id === auth.user?.id)
const isActiveWork = computed(() => isSelectedPro.value && job.value?.status === 'in_progress')
// Solicitud directa aceptada: el cliente todavía no pagó, así que no se puede finalizar
const awaitingPayment = computed(() => isSelectedPro.value && job.value?.status === 'accepted')

// Estado de mi presupuesto según en qué quedó el trabajo
const myQuoteLabel = computed(() => {
  const q = myQuote.value
  if (!q) return ''
  if (job.value?.status === 'cancelled') return '✕ Trabajo cancelado'
  if (q.status === 'accepted') return awaitingPayment.value ? '✅ Aceptado · esperando el pago del cliente' : '✅ Aceptado'
  if (q.status === 'rejected') return '❌ Rechazado'
  if (q.status === 'withdrawn') return 'Retirado'
  return '⏳ Pendiente'
})
// El profesional ya finalizó (subió fotos): queda a la espera de que el cliente confirme
const alreadyFinalized = computed(() => (job.value?.completion_photos?.length ?? 0) > 0)
// El stepper se muestra siempre (incluye la fase de presupuestos pendientes)
const showStepper = computed(() => !!job.value)

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
const distanceKm = computed<number | null>(() => {
  const cLat = auth.profile?.latitude, cLng = auth.profile?.longitude
  const j = job.value
  if (cLat == null || cLng == null || j?.latitude == null || j?.longitude == null) return null
  return haversineKm(cLat, cLng, j.latitude, j.longitude)
})

// Trabajos finalizados sin publicar que se toleran antes de bloquear. La regla del
// producto es 0; para pruebas locales se sube con VITE_MAX_UNPUBLISHED_JOBS en
// .env.local (archivo que no se commitea).
const MAX_UNPUBLISHED_JOBS = Number(import.meta.env.VITE_MAX_UNPUBLISHED_JOBS) || 0

// No se puede tomar un trabajo nuevo si hay trabajos finalizados sin publicar en la galería
async function requestQuote() {
  if (!auth.user?.id) return
  const pendientes = await jobsStore.unpublishedCompletedCount(auth.user.id)
  if (pendientes > MAX_UNPUBLISHED_JOBS) {
    const plural = pendientes > 1
    toast.error(`Tenés ${pendientes} trabajo${plural ? 's' : ''} finalizado${plural ? 's' : ''} sin publicar en tu galería. Subí las fotos del antes y después para publicarlo${plural ? 's' : ''} antes de tomar un nuevo trabajo.`)
    return
  }
  showQuoteModal.value = true
}

function onQuoteSent() {
  showQuoteModal.value = false
  toast.success('Presupuesto enviado exitosamente')
  router.replace('/professional/quotes')
}

function onCancelled() {
  showCancelModal.value = false
  router.replace('/professional/jobs-cancelled')
}
function onReported() {
  showReportModal.value = false
  router.replace('/professional/report-sent')
}

// Un trabajo EN PROCESO solo se puede cancelar si antes se denunció (causa)
async function requestCancel() {
  const j = job.value
  if (!j || !auth.user?.id) return
  if (j.status === 'in_progress') {
    const denunciado = await jobsStore.hasReportedCounterpart(auth.user.id, j.client_id)
    if (!denunciado) {
      toast.error('Para cancelar un trabajo en proceso primero tenés que denunciar al cliente. No se puede cancelar sin una causa.')
      showReportModal.value = true
      return
    }
  }
  showCancelModal.value = true
}
</script>

<template>
  <div class="px-4 py-5">
    <button
      class="inline-flex items-center gap-1 bg-terracota hover:bg-terracota-dark text-white text-sm font-semibold px-3 py-1.5 rounded-full active:scale-95 transition-all mb-5"
      @click="router.back()"
    >
      ‹ Volver
    </button>

    <AppSpinner v-if="jobsStore.loading && !job" class="py-16" />

    <template v-else-if="job">
      <div class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)]">
        <!-- Badges + distancia -->
        <div class="flex items-start justify-between gap-2 mb-3">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium text-dark">
              <span class="w-1.5 h-1.5 rounded-full bg-azul-medio" />
              {{ job.category?.name }}
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium" :class="urgencyTextColor(job.urgency)">
              <span class="w-1.5 h-1.5 rounded-full" :class="urgencyDotColor(job.urgency)" />
              {{ urgencyLabel(job.urgency) }}
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold" :class="jobEstadoBadge(job.status)">
              <span class="w-1.5 h-1.5 rounded-full bg-white/70" />
              {{ jobEstadoLabel(job.status) }}
            </span>
          </div>
          <span v-if="distanceKm != null" class="text-xs text-azul-medio whitespace-nowrap shrink-0 mt-1">
            a {{ distanceKm < 1 ? '<1' : distanceKm.toFixed(1).replace('.', ',') }}km
          </span>
        </div>

        <h1 class="text-lg font-bold text-dark leading-snug mb-1 wrap-break-word">{{ job.title }}</h1>
        <p class="text-xs text-azul-medio" :class="showStepper ? 'mb-3' : 'mb-4'">
          {{ [job.city, job.province].filter(Boolean).join(', ') }} · Hace {{ timeAgo(job.created_at) }}<template v-if="canQuote"> · {{ quotesCountLabel(quotesCount) }}</template>
        </p>

        <!-- Stepper (solo cuando el trabajo arrancó) -->
        <JobStatusStepper v-if="showStepper" :status="job.status" viewer="professional" class="mb-4" />

        <!-- Detalles -->
        <h2 class="text-sm font-semibold text-azul-acero mb-1">Detalles del trabajo</h2>
        <p class="text-sm text-dark leading-relaxed wrap-break-word whitespace-pre-line">{{ job.description }}</p>

        <!-- Fotos -->
        <template v-if="job.photos?.length">
          <h2 class="text-sm font-semibold text-azul-acero mt-4 mb-2">Fotos del trabajo</h2>
          <div class="grid grid-cols-3 gap-2">
            <a v-for="(url, i) in job.photos" :key="i" :href="url" target="_blank" class="block aspect-square rounded-xl overflow-hidden border border-azul-medio/15">
              <img :src="url" class="w-full h-full object-cover" alt="" />
            </a>
          </div>
        </template>

        <!-- Presupuesto ya enviado (pendiente, aceptado esperando pago, rechazado o cancelado) -->
        <div v-if="myQuote && !isActiveWork && job.status !== 'completed'" class="mt-4 pt-4 border-t border-azul-medio/10">
          <p class="text-sm font-semibold text-dark mb-1">Tu presupuesto</p>
          <p class="text-xl font-bold text-azul-acero">{{ formatCurrency(myQuote.amount) }}</p>
          <p v-if="myQuote.message" class="text-sm text-azul-medio mt-1">{{ myQuote.message }}</p>
          <p class="text-xs text-azul-medio mt-2">Estado: {{ myQuoteLabel }}</p>
        </div>
      </div>

      <!-- Aceptado pero sin pagar: el trabajo todavía no arrancó (solo se puede cancelar) -->
      <button
        v-if="awaitingPayment"
        class="w-full inline-flex items-center justify-center gap-1.5 border border-terracota text-terracota text-sm font-semibold py-3 rounded-xl transition-colors active:scale-[0.99] hover:bg-terracota/5 mt-4"
        @click="requestCancel"
      >
        ✕ Cancelar trabajo
      </button>

      <!-- CTA Enviar presupuesto -->
      <button
        v-if="!myQuote && canQuote"
        class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] mt-4"
        @click="requestQuote"
      >
        Enviar presupuesto
      </button>

      <!-- Acciones de trabajo en proceso -->
      <template v-if="isActiveWork">
        <!-- Ya finalizado por el profesional: esperando confirmación del cliente -->
        <div v-if="alreadyFinalized" class="mt-4 rounded-xl bg-amarillo/15 border border-amarillo/40 px-4 py-3 text-center">
          <p class="text-sm font-semibold text-dark">✓ Trabajo finalizado</p>
          <p class="text-xs text-azul-medio mt-0.5">Esperando que el cliente confirme la finalización.</p>
        </div>
        <template v-else>
          <!-- Finalizar arriba -->
          <button
            class="w-full bg-amarillo hover:bg-amarillo-dark text-dark font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] mt-4"
            @click="router.push(`/professional/jobs/${job.id}/finish`)"
          >
            Finalizar trabajo
          </button>
          <!-- Denunciar + Cancelar abajo -->
          <div class="flex gap-3 mt-3">
            <button
              class="flex-1 inline-flex items-center justify-center gap-1.5 border border-terracota text-terracota text-sm font-semibold py-3 rounded-xl transition-colors active:scale-[0.99] hover:bg-terracota/5"
              @click="showReportModal = true"
            >
              🚩 Denunciar al cliente
            </button>
            <button
              class="flex-1 inline-flex items-center justify-center gap-1.5 border border-terracota text-terracota text-sm font-semibold py-3 rounded-xl transition-colors active:scale-[0.99] hover:bg-terracota/5"
              @click="requestCancel"
            >
              ✕ Cancelar trabajo
            </button>
          </div>
        </template>
      </template>

      <!-- Completado: ir al chat / calificar -->
      <div v-if="job.status === 'completed' && isSelectedPro" class="mt-4">
        <AppButton variant="secondary" full @click="router.push(`/professional/jobs/${job.id}/rate-client`)">
          ⭐ Calificar al cliente
        </AppButton>
      </div>
    </template>

    <!-- Modales -->
    <SendQuoteModal
      v-if="showQuoteModal && job"
      :job="job"
      @close="showQuoteModal = false"
      @sent="onQuoteSent"
    />
    <CancelJobModal
      v-if="showCancelModal && job"
      :job="job"
      @close="showCancelModal = false"
      @cancelled="onCancelled"
    />
    <ReportJobModal
      v-if="showReportModal && job"
      :job="job"
      target="client"
      @close="showReportModal = false"
      @sent="onReported"
    />
  </div>
</template>
