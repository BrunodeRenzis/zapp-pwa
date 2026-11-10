<script setup lang="ts">
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import { formatCurrency, timeAgoShort } from '@/shared/utils/formatters'
import { proJobProgress, feedJobProgress, type JobPersonInfo } from '@/modules/jobs/utils/jobProgress'
import { autoConfirmLabel } from '@/modules/jobs/utils/autoConfirm'
import { fetchJobReports, type JobReport } from '@/modules/jobs/services/jobReports'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'
import SendQuoteModal from '@/modules/jobs/components/SendQuoteModal.vue'
import JobCardHeader from '@/modules/jobs/components/JobCardHeader.vue'
import JobPerson from '@/modules/jobs/components/JobPerson.vue'
import JobProgressBar from '@/modules/jobs/components/JobProgressBar.vue'
import CancelJobModal from '@/modules/jobs/components/CancelJobModal.vue'
import ReportJobModal from '@/modules/jobs/components/ReportJobModal.vue'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import { supabase } from '@/lib/supabase'
import JobOptionsSheet from '@/modules/jobs/components/JobOptionsSheet.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()
const { gate } = usePremiumGate()

const showQuoteModal = ref(false)
const showCancelModal = ref(false)
const showReportModal = ref(false)
// Presupuestos pendientes del trabajo, de todos los profesionales (los cuenta el servidor)
const quotesCount = ref(0)
// Trabajos en curso del profesional: si ya llegó al límite del plan gratuito,
// el botón de presupuestar muestra la marca Premium antes de tocarlo
const activeCount = ref(0)
const quoteLimitReached = computed(() =>
  !auth.isPremium && activeCount.value >= auth.planLimits.max_active_jobs
)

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
  const [counts, enCurso] = await Promise.all([
    jobsStore.quoteCounts([props.id]),
    me && !auth.isPremium ? jobsStore.activeJobsCount(me) : Promise.resolve(0),
    loadMyReview()
  ])
  quotesCount.value = counts[props.id] ?? 0
  activeCount.value = enCurso
  await loadReports()
})

// El cliente acepta, paga, cancela o confirma la finalización: se ve sin recargar
useLiveRefresh(
  [
    { table: 'jobs', filter: `id=eq.${props.id}` },
    { table: 'job_quotes', filter: `job_id=eq.${props.id}` }
  ],
  async () => {
    await jobsStore.fetchJob(props.id, { silent: true })
    quotesCount.value = (await jobsStore.quoteCounts([props.id]))[props.id] ?? 0
  }
)

const job = computed(() => jobsStore.currentJob)
const myQuote = computed(() => job.value?.quotes?.find(q => q.professional_id === auth.user?.id))
const canQuote = computed(() => job.value?.status === 'open' || job.value?.status === 'quoted')
// Solo presupuesta quien ya verificó el backoffice (la base también lo controla: SQL 20).
// false = rechazado; null = todavía sin revisar, o se le vencieron las acreditaciones.
const isVerified = computed(() => auth.profile?.is_verified === true)
const verificationRejected = computed(() => auth.profile?.is_verified === false)
const isSelectedPro = computed(() => job.value?.selected_professional_id === auth.user?.id)
const isActiveWork = computed(() => isSelectedPro.value && job.value?.status === 'in_progress')
// Solicitud directa aceptada: el cliente todavía no pagó, así que no se puede finalizar
const awaitingPayment = computed(() => isSelectedPro.value && job.value?.status === 'accepted')

// Estado de mi presupuesto según en qué quedó el trabajo
const myQuoteLabel = computed(() => {
  const q = myQuote.value
  if (!q) return ''
  if (job.value?.status === 'cancelled') return 'Trabajo cancelado'
  if (q.status === 'accepted') return awaitingPayment.value ? 'Aceptado · esperando el pago del cliente' : 'Aceptado'
  if (q.status === 'rejected') return 'Rechazado'
  if (q.status === 'withdrawn') return 'Retirado'
  return 'Pendiente'
})
// El profesional ya finalizó (subió fotos): queda a la espera de que el cliente confirme
const alreadyFinalized = computed(() => (job.value?.completion_photos?.length ?? 0) > 0)
const autoConfirmDay = computed(() => autoConfirmLabel(job.value?.finished_at))

// Denuncia del cliente sobre este trabajo: el profesional la ve y puede contar su versión
const reports = ref<JobReport[]>([])
const clientReport = computed(() => [...reports.value].reverse().find(r => !r.mine) ?? null)
const answeredReport = computed(() =>
  !!clientReport.value && reports.value.some(r => r.mine && r.created_at >= clientReport.value!.created_at)
)
const showResponseModal = ref(false)

// Mi calificación al cliente en este trabajo (se califica una sola vez; suele ser al finalizar)
const myReview = ref<{ rating: number } | null>(null)
const reviewChecked = ref(false)
async function loadMyReview() {
  const me = auth.user?.id
  if (!me) return
  const { data } = await supabase
    .from('reviews')
    .select('rating')
    .eq('job_id', props.id)
    .eq('reviewer_id', me)
    .limit(1)
    .maybeSingle()
  myReview.value = data
  reviewChecked.value = true
}

async function loadReports() {
  reports.value = isSelectedPro.value ? await fetchJobReports(props.id) : []
}
async function onResponseSent() {
  showResponseModal.value = false
  toast.success('Enviamos tu versión. El equipo la va a tener en cuenta.')
  await loadReports()
}
// "Más opciones": cancelar (y denunciar al cliente si el trabajo está en proceso)
const showOptions = ref(false)
const moreOptions = computed(() => {
  if (awaitingPayment.value) {
    return [{ label: 'Cancelar trabajo', icon: 'x' as const, tone: 'rojo' as const, onSelect: requestCancel }]
  }
  if (isActiveWork.value && !alreadyFinalized.value) {
    return [
      { label: 'Denunciar al cliente', icon: 'flag' as const, tone: 'terracota' as const, onSelect: () => { showReportModal.value = true } },
      { label: 'Cancelar trabajo', icon: 'x' as const, tone: 'rojo' as const, onSelect: requestCancel }
    ]
  }
  return []
})

// El cliente del trabajo (fila de persona de la cabecera)
const clientPerson = computed<JobPersonInfo | null>(() => {
  const c = job.value?.client as any
  if (!c?.full_name) return null
  return { name: c.full_name, avatarUrl: c.avatar_url, rating: c.rating_avg, ratingCount: c.rating_count, role: 'Cliente' }
})

// Etiqueta y avance (los mismos que en las tarjetas de Inicio y Mis presupuestos)
const progress = computed(() =>
  !myQuote.value && canQuote.value
    ? feedJobProgress(job.value!, quotesCount.value)
    : proJobProgress(job.value!, {
        meId: auth.user?.id,
        myQuoteStatus: myQuote.value?.status,
        clientName: clientPerson.value?.name,
        rated: !!myReview.value
      })
)

function distanceLabel(km: number | null): string | null {
  return km == null ? null : `a ${km < 1 ? '<1' : km.toFixed(1).replace('.', ',')} km`
}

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

// Antes de presupuestar: no puede haber trabajos finalizados sin publicar en la
// galería, ni más trabajos en curso de los que permite el plan.
async function requestQuote() {
  if (!auth.user?.id) return
  if (!isVerified.value) return
  const [pendientes, enCurso] = await Promise.all([
    jobsStore.unpublishedCompletedCount(auth.user.id),
    jobsStore.activeJobsCount(auth.user.id)
  ])
  if (pendientes > MAX_UNPUBLISHED_JOBS) {
    const plural = pendientes > 1
    toast.error(`Tenés ${pendientes} trabajo${plural ? 's' : ''} finalizado${plural ? 's' : ''} sin publicar en tu galería. Subí las fotos del antes y después para publicarlo${plural ? 's' : ''} antes de tomar un nuevo trabajo.`)
    return
  }
  activeCount.value = enCurso
  const maxActive = auth.planLimits.max_active_jobs
  if (enCurso >= maxActive) {
    gate(`Con el plan gratuito podés tener hasta ${maxActive} trabajos en curso a la vez. Terminá alguno o pasate a Premium para tomar trabajos sin límite.`)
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
  <div class="h-full flex flex-col">
    <AppSubHeader title-tag="p" title="Detalle del trabajo" fallback="/professional/feed" />

    <div class="flex-1 min-h-0 overflow-y-auto px-4 py-5">

    <AppSpinner v-if="jobsStore.loading && !job" class="py-16" />

    <template v-else-if="job">
      <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4">
        <JobCardHeader
          :title="job.title"
          :category-name="job.category?.name"
          :meta="[job.category?.name, job.city, distanceLabel(distanceKm), timeAgoShort(job.created_at)]"
          :urgency="canQuote ? job.urgency : null"
          :status-label="progress.statusLabel"
          :status-tone="progress.statusTone"
          large
          heading-tag="h1"
        />

        <!-- El cliente (y, si el trabajo es mío, lo que cobro) -->
        <JobPerson
          v-if="clientPerson"
          :person="clientPerson"
          :amount="isSelectedPro && job.status !== 'accepted' ? (myQuote?.amount ?? null) : null"
          amount-note="Tu presupuesto"
          class="mt-4 pt-4 border-t border-azul-gris/10"
        >
          <template #action>
            <RouterLink
              v-if="isSelectedPro && (job.status === 'in_progress' || job.status === 'completed')"
              :to="`/professional/chat?job=${job.id}`"
              class="w-9 h-9 rounded-button bg-azul-acero/10 text-azul-acero hover:bg-azul-acero/15 flex items-center justify-center shrink-0 transition-colors"
              :aria-label="`Chat con ${clientPerson?.name.split(' ')[0]}`"
              :title="`Chat con ${clientPerson?.name.split(' ')[0]}`"
            >
              <AppIcon name="message" :size="18" />
            </RouterLink>
          </template>
        </JobPerson>

        <JobProgressBar v-if="progress.step != null" :step="progress.step" :label="progress.stepLabel" class="mt-4" />

        <!-- Detalles -->
        <h2 class="text-sm font-semibold text-azul-acero mt-4 mb-1">Detalles del trabajo</h2>
        <p class="text-sm text-dark leading-relaxed wrap-break-word whitespace-pre-line">{{ job.description }}</p>

        <!-- Fotos -->
        <template v-if="job.photos?.length">
          <h2 class="text-sm font-semibold text-azul-acero mt-4 mb-2">Fotos del trabajo</h2>
          <div class="grid grid-cols-3 gap-2">
            <a v-for="(url, i) in job.photos" :key="i" :href="url" target="_blank" class="block aspect-square overflow-hidden border border-azul-medio/15">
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

      <!-- CTA Enviar presupuesto -->
      <template v-if="!myQuote && canQuote">
        <button
          v-if="isVerified"
          class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] mt-4 flex items-center justify-center gap-2"
          @click="requestQuote"
        >
          Enviar presupuesto
          <PremiumBadge v-if="quoteLimitReached" />
        </button>
        <!-- Sin verificar: todavía no puede presupuestar -->
        <div v-else class="mt-4 rounded-xl border border-azul-medio/20 bg-azul-medio/10 px-3.5 py-3">
          <p class="flex items-center gap-2 text-sm font-bold text-dark">
            <AppIcon name="shield" :size="16" class="text-azul-acero" />
            Todavía no podés presupuestar
          </p>
          <p class="mt-1.5 text-xs leading-snug text-azul-medio-dark">
            <template v-if="verificationRejected">
              No pudimos verificar tu perfil. Subí una matrícula o certificado vigente para que lo volvamos a revisar.
            </template>
            <template v-else>
              Primero el equipo de Zapp tiene que verificar tu perfil. Si todavía no subiste tu matrícula o certificado, subilo desde tus acreditaciones.
            </template>
          </p>
          <RouterLink
            to="/professional/profile?seccion=acreditaciones"
            class="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-azul-acero hover:underline"
          >
            Ver mis acreditaciones
            <AppIcon name="chevron-right" :size="14" />
          </RouterLink>
        </div>
      </template>

      <!-- Acciones de trabajo en proceso -->
      <template v-if="isActiveWork">
        <!-- El cliente denunció este trabajo: qué reclama y la opción de contar su versión -->
        <div v-if="clientReport" class="mt-4 rounded-xl border border-terracota/30 bg-terracota/10 px-3.5 py-3">
          <p class="flex items-center gap-2 text-sm font-bold text-dark">
            <AppIcon name="flag" :size="16" class="text-terracota" />
            {{ clientPerson?.name.split(' ')[0] ?? 'El cliente' }} reportó un problema
          </p>
          <p class="text-xs text-azul-medio-dark leading-snug mt-1.5">Motivo: {{ clientReport.reason }}</p>
          <p v-if="clientReport.description" class="text-xs text-azul-medio-dark leading-snug italic mt-0.5">“{{ clientReport.description }}”</p>
          <p class="text-xs text-azul-medio-dark leading-snug mt-1.5">
            {{ alreadyFinalized ? 'El pago queda retenido hasta que el equipo lo revise.' : 'El equipo lo va a revisar.' }}
          </p>
          <p v-if="answeredReport" class="inline-flex items-center gap-1.5 text-xs font-semibold text-dark mt-2">
            <AppIcon name="check" :size="14" />
            Enviaste tu versión. El equipo la va a tener en cuenta.
          </p>
          <button
            v-else
            type="button"
            class="mt-2.5 inline-flex rounded-button bg-terracota hover:bg-terracota-dark text-white text-xs font-semibold px-3.5 py-1.5 transition-colors active:scale-95"
            @click="showResponseModal = true"
          >
            Contar tu versión
          </button>
        </div>

        <!-- Ya finalizado por el profesional: esperando confirmación del cliente -->
        <div v-if="alreadyFinalized" class="mt-4 flex items-center gap-2.5 rounded-lg px-3 py-2.5 bg-amarillo/30 text-dark">
          <AppIcon name="clock" :size="16" />
          <p class="text-[13px] leading-snug">
            Subiste las fotos. Esperando que {{ clientPerson?.name.split(' ')[0] ?? 'el cliente' }} confirme la finalización.
            <template v-if="autoConfirmDay && !clientReport">Si no lo confirma, el pago se libera solo {{ autoConfirmDay }}.</template>
          </p>
        </div>
        <!-- Finalizar (acción principal) -->
        <button
          v-else
          class="w-full bg-amarillo hover:bg-amarillo-dark text-dark font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] mt-4 inline-flex items-center justify-center gap-2"
          @click="router.push(`/professional/jobs/${job.id}/finish`)"
        >
          <AppIcon name="camera" :size="18" />
          Finalizar trabajo
        </button>

      </template>

      <!-- Completado: ir al chat / calificar -->
      <div v-if="job.status === 'completed' && isSelectedPro && reviewChecked" class="mt-4">
        <p v-if="myReview" class="flex items-center justify-center gap-1.5 py-2 text-sm text-azul-medio">
          <AppIcon name="star" :size="16" class="text-amarillo-dark" />
          Ya calificaste a {{ clientPerson?.name.split(' ')[0] ?? 'el cliente' }} con {{ myReview.rating }} de 5
        </p>
        <AppButton v-else variant="secondary" full @click="router.push(`/professional/jobs/${job.id}/rate-client`)">
          <AppIcon name="star" :size="16" />
          Calificar al cliente
        </AppButton>
      </div>

      <!-- Acciones secundarias (denunciar, cancelar): en un menú, no en primer plano -->
      <button
        v-if="moreOptions.length"
        type="button"
        class="mx-auto mt-4 flex items-center gap-1.5 text-sm font-semibold text-azul-medio-dark py-2 px-4 rounded-button hover:bg-azul-medio/10 transition-colors"
        @click="showOptions = true"
      >
        <AppIcon name="more" :size="18" />
        Más opciones
      </button>
      <JobOptionsSheet v-model:open="showOptions" :title="job.title" :options="moreOptions" />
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
    <ReportJobModal
      v-if="showResponseModal && job"
      :job="job"
      target="client"
      response
      @close="showResponseModal = false"
      @sent="onResponseSent"
    />
    </div>
  </div>
</template>
