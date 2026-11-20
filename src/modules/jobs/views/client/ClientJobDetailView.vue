<script setup lang="ts">
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import { formatCurrency, timeAgoShort } from '@/shared/utils/formatters'
import { rankingScore, relevanceScore } from '@/shared/utils/rating'
import { clientJobProgress, type JobPersonInfo } from '@/modules/jobs/utils/jobProgress'
import { autoConfirmLabel } from '@/modules/jobs/utils/autoConfirm'
import { fetchJobReports, fetchMyReports, type JobReport, type MyReport } from '@/modules/jobs/services/jobReports'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import FavoriteButton from '@/modules/favorites/components/FavoriteButton.vue'
import ReviewModal from '@/shared/components/ReviewModal.vue'
import JobCardHeader from '@/modules/jobs/components/JobCardHeader.vue'
import JobPerson from '@/modules/jobs/components/JobPerson.vue'
import JobProgressBar from '@/modules/jobs/components/JobProgressBar.vue'
import JobNextStep from '@/modules/jobs/components/JobNextStep.vue'
import QuoteCard from '@/modules/jobs/components/QuoteCard.vue'
import SortQuotesModal from '@/modules/jobs/components/SortQuotesModal.vue'
import CancelJobModal from '@/modules/jobs/components/CancelJobModal.vue'
import type { QuoteSort } from '@/modules/jobs/components/SortQuotesModal.vue'
import ReportJobModal from '@/modules/jobs/components/ReportJobModal.vue'
import ReportStatusCard from '@/modules/jobs/components/ReportStatusCard.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import JobOptionsSheet from '@/modules/jobs/components/JobOptionsSheet.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const accepting = ref<string | null>(null)
const showReviewModal = ref(false)
const submittingReview = ref(false)
const existingReview = ref<{ rating: number; comment: string | null } | null>(null)
const showCancelModal = ref(false)
async function onCancelled() {
  showCancelModal.value = false
  toast.success('Trabajo cancelado')
  await jobsStore.fetchJob(props.id)
}
const showReportModal = ref(false)
function onReported() {
  showReportModal.value = false
  router.replace({ path: '/client/report-sent', query: { trabajo: props.id } })
}

const confirming = ref(false)
async function confirmarFinalizacion() {
  if (!job.value || !proFinalized.value) return
  confirming.value = true
  try {
    const { error } = await supabase.from('jobs').update({ status: 'completed' }).eq('id', job.value.id)
    if (error) throw new Error(error.message)
    await jobsStore.fetchJob(props.id)
    showReviewModal.value = true
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al confirmar la finalización')
  } finally {
    confirming.value = false
  }
}

async function requestCancel() {
  const j = job.value
  if (!j || !auth.user?.id) return
  if (j.status === 'in_progress' && proFinalized.value) {
    toast.error('El profesional ya finalizó el trabajo. Si hay un problema, denuncialo y lo revisa el equipo.')
    return
  }
  if (j.status === 'in_progress') {
    const denunciado = j.selected_professional_id
      ? await jobsStore.hasReportedCounterpart(auth.user.id, j.selected_professional_id)
      : false
    if (!denunciado) {
      toast.error('Para cancelar un trabajo en proceso primero tenés que denunciar al profesional. No se puede cancelar sin una causa.')
      showReportModal.value = true
      return
    }
  }
  showCancelModal.value = true
}
const sortBy = ref<QuoteSort>('relevancia')
const showSortModal = ref(false)

const isDirect = computed(() => job.value?.is_direct === true)
const proFinalized = computed(() => (job.value?.completion_photos?.length ?? 0) > 0)
const autoConfirmDay = computed(() => autoConfirmLabel(job.value?.finished_at))
const reports = ref<JobReport[]>([])
const reportedAfterFinish = computed(() => proFinalized.value && reports.value.some(r => r.mine))
const myReport = ref<MyReport | null>(null)
async function loadReports() {
  const [all, mine] = await Promise.all([
    fetchJobReports(props.id),
    auth.user?.id ? fetchMyReports(auth.user.id, props.id).catch(() => []) : []
  ])
  reports.value = all
  myReport.value = mine[0] ?? null
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
function distanceOf(quote: any): number | null {
  const cLat = auth.profile?.latitude, cLng = auth.profile?.longitude
  const pLat = quote.professional?.latitude, pLng = quote.professional?.longitude
  if (cLat == null || cLng == null || pLat == null || pLng == null) return null
  return haversineKm(cLat, cLng, pLat, pLng)
}
function verPerfil(quote: any) {
  router.push({ path: `/client/professionals/${quote.professional_id}`, query: { fromJob: props.id, q: quote.id } })
}

onMounted(async () => {
  const loaded = await jobsStore.fetchJob(props.id)
  if (!loaded || loaded.client_id !== auth.user?.id) {
    toast.error('No tenés acceso a este trabajo.')
    router.replace('/client/jobs')
    return
  }
  await Promise.all([checkExistingReview(), loadReports()])
})

useLiveRefresh(
  [
    { table: 'jobs', filter: `id=eq.${props.id}` },
    { table: 'job_quotes', filter: `job_id=eq.${props.id}` },
    { table: 'job_payments', filter: `job_id=eq.${props.id}` }
  ],
  async () => {
    await jobsStore.fetchJob(props.id, { silent: true })
    await checkExistingReview()
  }
)

const job = computed(() => jobsStore.currentJob)

const pendingQuotes = computed(() => {
  const list = [...(job.value?.quotes?.filter(q => q.status === 'pending') ?? [])]
  if (sortBy.value === 'precio') {
    return list.sort((a, b) => a.amount - b.amount)
  }
  if (sortBy.value === 'distancia') {
    return list.sort((a, b) => (distanceOf(a) ?? Infinity) - (distanceOf(b) ?? Infinity))
  }
  if (sortBy.value === 'rating') {
    return list.sort((a, b) => scoreOf(b) - scoreOf(a))
  }
  return list.sort((a, b) => relevanceOf(b) - relevanceOf(a))
})

const acceptedQuote = computed(() =>
  job.value?.quotes?.find(q => q.id === job.value?.accepted_quote_id)
)

const proPerson = computed<JobPersonInfo | null>(() => {
  const pro = (acceptedQuote.value as any)?.professional
  if (!pro) return null
  return { name: pro.full_name ?? 'Profesional', avatarUrl: pro.avatar_url, rating: pro.rating_avg, ratingCount: pro.rating_count, role: 'Profesional' }
})

const hasPayment = computed(() =>
  !!job.value?.accepted_quote_id && ['in_progress', 'completed', 'cancelled'].includes(job.value.status)
)

const AMOUNT_NOTES: Record<string, string> = { accepted: 'A pagar', in_progress: 'En garantía', completed: 'Pagado' }
const amountNote = computed(() => AMOUNT_NOTES[job.value?.status ?? ''])

const progress = computed(() => {
  const amounts = pendingQuotes.value.map(q => q.amount).filter((a): a is number => a != null)
  return clientJobProgress(job.value!, {
    pendingQuotes: pendingQuotes.value.length,
    minQuote: amounts.length ? Math.min(...amounts) : null,
    proName: proPerson.value?.name,
    rated: !!existingReview.value
  })
})

const showOptions = ref(false)
const moreOptions = computed(() => {
  const status = job.value?.status
  if (!status || !['open', 'quoted', 'accepted', 'in_progress'].includes(status)) return []
  const finished = status === 'in_progress' && proFinalized.value
  return [
    ...(status === 'in_progress' && !reportedAfterFinish.value
      ? [{ label: 'Denunciar al profesional', icon: 'flag' as const, tone: 'terracota' as const, onSelect: () => { showReportModal.value = true } }]
      : []),
    ...(finished ? [] : [{ label: 'Cancelar trabajo', icon: 'x' as const, tone: 'rojo' as const, onSelect: requestCancel }])
  ]
})

function elegirPresupuesto(quoteId: string) {
  router.push(`/client/jobs/${props.id}/confirm/${quoteId}`)
}

function isBoosted(quote: any): boolean {
  return quote.professional?.is_premium === true
}
function scoreOf(quote: any): number {
  return rankingScore(quote.professional?.rating_avg, quote.professional?.rating_count)
}
function relevanceOf(quote: any): number {
  return relevanceScore(quote.professional?.rating_avg, quote.professional?.rating_count, quote.professional?.is_premium)
}
function isRecommended(quote: any): boolean {
  return (quote.professional?.rating_avg ?? 0) >= 4.5 && (quote.professional?.rating_count ?? 0) >= 3
}

async function checkExistingReview() {
  if (!job.value?.selected_professional_id || !auth.user?.id) return
  const { data } = await supabase
    .from('reviews')
    .select('rating, comment')
    .eq('job_id', props.id)
    .eq('reviewer_id', auth.user.id)
    .maybeSingle()
  existingReview.value = data
}

async function acceptQuote(quoteId: string, professionalId: string) {
  if (!job.value) return
  accepting.value = quoteId
  try {
    if (isDirect.value) {
      const { error } = await supabase
        .from('jobs')
        .update({ status: 'accepted', selected_professional_id: professionalId, accepted_quote_id: quoteId })
        .eq('id', job.value.id)
      if (error) throw new Error(error.message)
      await supabase.from('job_quotes').update({ status: 'accepted' }).eq('id', quoteId)
      toast.success('Presupuesto aceptado. Confirmá el pago para empezar.')
      await jobsStore.fetchJob(props.id)
      return
    }

    router.push(`/client/jobs/${job.value.id}/confirm/${quoteId}`)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al aceptar')
  } finally {
    accepting.value = null
  }
}

function payAndStart() {
  if (!job.value?.accepted_quote_id) return
  router.push(`/client/jobs/${job.value.id}/pay/${job.value.accepted_quote_id}`)
}

async function submitReview(payload: { rating: number; comment: string }) {
  if (!auth.user?.id || !job.value?.selected_professional_id) return
  submittingReview.value = true
  try {
    const { error } = await supabase.from('reviews').insert({
      job_id: job.value.id,
      reviewer_id: auth.user.id,
      reviewed_id: job.value.selected_professional_id,
      rating: payload.rating,
      comment: payload.comment || null
    })
    if (error) throw new Error(error.message)
    existingReview.value = { rating: payload.rating, comment: payload.comment || null }
    toast.success('¡Gracias por tu calificación!')
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al enviar la calificación')
  } finally {
    submittingReview.value = false
    showReviewModal.value = false
  }
}
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title-tag="p" title="Detalle del trabajo" fallback="/client/jobs" />

    <div class="relative flex-1 min-h-0 overflow-y-auto px-4 py-5">

    <AppSpinner v-if="jobsStore.loading && !job" class="py-16" />

    <template v-else-if="job">
      <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4 mb-5">
        <JobCardHeader
          :title="job.title"
          :category-name="job.category?.name"
          :meta="[job.category?.name, job.city, timeAgoShort(job.created_at)]"
          :urgency="job.status === 'open' || job.status === 'quoted' ? job.urgency : null"
          :status-label="progress.statusLabel"
          :status-tone="progress.statusTone"
          large
          heading-tag="h1"
        />

        <JobPerson
          v-if="proPerson"
          :person="proPerson"
          :amount="acceptedQuote?.amount ?? null"
          :amount-note="amountNote"
          :amount-note-icon="job.status === 'in_progress' ? 'shield' : undefined"
          class="mt-4 pt-4 border-t border-azul-gris/10"
        >
          <template #action>
            <div class="flex gap-2">
              <RouterLink
                v-if="hasPayment"
                :to="`/client/jobs/${job.id}/receipt`"
                class="w-9 h-9 rounded-button bg-azul-acero/10 text-azul-acero hover:bg-azul-acero/15 flex items-center justify-center shrink-0 transition-colors"
                aria-label="Ver comprobante de pago"
                title="Ver comprobante de pago"
              >
                <AppIcon name="clipboard-list" :size="18" />
              </RouterLink>
              <RouterLink
                v-if="job.status === 'in_progress' || job.status === 'completed'"
                :to="`/client/chat?job=${job.id}`"
                class="w-9 h-9 rounded-button bg-azul-acero/10 text-azul-acero hover:bg-azul-acero/15 flex items-center justify-center shrink-0 transition-colors"
                :aria-label="`Chat con ${proPerson?.name.split(' ')[0]}`"
                :title="`Chat con ${proPerson?.name.split(' ')[0]}`"
              >
                <AppIcon name="message" :size="18" />
              </RouterLink>
            </div>
          </template>
        </JobPerson>

        <JobProgressBar v-if="progress.step != null" :step="progress.step" :label="progress.stepLabel" class="mt-4" />

        <h2 class="text-sm font-semibold text-azul-acero mt-4 mb-1">Detalles del trabajo</h2>
        <p class="text-sm text-dark leading-relaxed">{{ job.description }}</p>

        <template v-if="job.photos?.length">
          <h2 class="text-sm font-semibold text-azul-acero mt-4 mb-2">Fotos del trabajo</h2>
          <div class="flex gap-2 overflow-x-auto scrollbar-hide">
            <a
              v-for="(url, i) in job.photos"
              :key="i"
              :href="url"
              target="_blank"
              class="block w-28 h-28 overflow-hidden border border-azul-medio/15 shrink-0"
            >
              <img :src="url" class="w-full h-full object-cover" alt="" />
            </a>
          </div>
        </template>
      </div>

      <ReportStatusCard v-if="myReport" :report="myReport" role="client" class="mb-5" />

      <template v-if="job.status === 'in_progress'">
        <button
          v-if="proFinalized"
          class="w-full bg-amarillo hover:bg-amarillo-dark disabled:opacity-60 text-dark font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="confirming"
          @click="confirmarFinalizacion"
        >
          <AppIcon v-if="confirming" name="spinner" :size="16" class="animate-spin" />
          <AppIcon v-else name="check-circle" :size="18" />
          Confirmar finalización del trabajo
        </button>
        <p v-if="reportedAfterFinish" class="text-xs text-azul-medio leading-snug text-center mt-2 px-2">
          Reportaste un problema con este trabajo. El equipo lo va a revisar y, mientras tanto, el pago queda retenido. Si se resolvió, podés confirmar igual.
        </p>
        <p v-else-if="proFinalized && autoConfirmDay" class="text-xs text-azul-medio leading-snug text-center mt-2 px-2">
          Si no lo confirmás ni denunciás un problema, se confirma solo {{ autoConfirmDay }} y se le libera el pago al profesional.
        </p>
        <JobNextStep v-else-if="progress.next" :next="progress.next" />

      </template>

      <template v-if="job.status === 'completed'">
        <AppCard class="mb-4">
          <p class="font-semibold text-green-700 mb-2 inline-flex items-center gap-2">
            <AppIcon name="check-circle" :size="18" />
            Trabajo completado
          </p>
          <div v-if="existingReview" class="mt-2 p-3 bg-crema rounded-lg">
            <p class="text-xs text-azul-medio mb-1">Tu calificación</p>
            <div class="flex gap-0.5">
              <AppIcon v-for="n in 5" :key="n" name="star" :size="18" :filled="n <= existingReview.rating" :class="n <= existingReview.rating ? 'text-amarillo' : 'text-azul-medio/20'" />
            </div>
            <p v-if="existingReview.comment" class="text-xs text-azul-medio mt-1 italic">"{{ existingReview.comment }}"</p>
          </div>
          <AppButton v-else full @click="showReviewModal = true">
            <AppIcon name="star" :size="16" />
            Calificar al profesional
          </AppButton>
          <FavoriteButton
            v-if="job.selected_professional_id"
            :professional-id="job.selected_professional_id"
            :name="acceptedQuote?.professional?.full_name?.split(' ')[0] || 'este profesional'"
            class="mt-3 w-full"
          />
        </AppCard>
      </template>

      <template v-if="job.status === 'accepted'">
        <AppCard class="mb-4">
          <p class="font-semibold text-dark mb-1">Presupuesto aceptado</p>
          <p class="text-3xl font-bold text-azul-acero mb-1">{{ formatCurrency(acceptedQuote?.amount ?? 0) }}</p>
          <p class="text-xs text-azul-medio mb-4">
            Confirmá el pago para coordinar con
            <span class="font-medium text-dark">{{ acceptedQuote?.professional?.full_name }}</span>
            y habilitar el chat.
          </p>
          <button
            class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
            @click="payAndStart"
          >
            <AppIcon name="credit-card" :size="18" />
            Pagar presupuesto
          </button>
          <p class="text-[10px] text-azul-medio/60 mt-2 text-center">
            Pagás con MercadoPago. El monto queda en garantía hasta que confirmes que el trabajo está terminado.
          </p>
        </AppCard>
      </template>

      <template v-if="job.status === 'open' || job.status === 'quoted'">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-base font-bold text-dark">
            {{ isDirect ? 'Respuesta del profesional' : 'Presupuestos' }}
          </h2>
          <button
            v-if="!isDirect && pendingQuotes.length > 1"
            class="inline-flex items-center gap-1.5 bg-azul-acero text-white text-xs font-semibold px-3 py-1.5 rounded-button active:scale-95 transition-transform"
            @click="showSortModal = true"
          >
            Ordenar por
            <AppIcon name="arrows-up-down" :size="13" />
          </button>
        </div>

        <div v-if="!pendingQuotes.length" class="text-center py-10 text-azul-medio text-sm bg-crema/60 rounded-xl">
          {{ isDirect
            ? 'Esperando que el profesional responda tu solicitud.'
            : 'Todavía no recibiste presupuestos. Los profesionales te contactarán pronto.' }}
        </div>

        <div v-else class="flex flex-col gap-3">
          <QuoteCard
            v-for="quote in pendingQuotes"
            :key="quote.id"
            :quote="quote"
            :distance-km="distanceOf(quote)"
            :boosted="isBoosted(quote)"
            :recommended="isRecommended(quote)"
            :direct="isDirect"
            :accepting="accepting === quote.id"
            @profile="verPerfil(quote)"
            @choose="isDirect ? acceptQuote(quote.id, quote.professional_id) : elegirPresupuesto(quote.id)"
          />
        </div>
      </template>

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

    <ReviewModal
      v-if="showReviewModal && job?.selected_professional_id"
      :professional-name="acceptedQuote?.professional?.full_name ?? 'el profesional'"
      :loading="submittingReview"
      @submit="submitReview"
      @skip="showReviewModal = false"
    />

    <CancelJobModal
      v-if="showCancelModal && job"
      :job="job"
      :reasons="['Ya resolví el problema', 'Me equivoqué al publicar', 'Prefiero resolverlo de otra forma', 'Otro']"
      @close="showCancelModal = false"
      @cancelled="onCancelled"
    />

    <ReportJobModal
      v-if="showReportModal && job"
      :job="job"
      @close="showReportModal = false"
      @sent="onReported"
    />

    <SortQuotesModal
      v-if="showSortModal"
      :initial="sortBy"
      @close="showSortModal = false"
      @apply="(s) => { sortBy = s; showSortModal = false }"
    />
    </div>
  </div>
</template>
