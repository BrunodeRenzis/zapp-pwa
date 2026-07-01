<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import { urgencyLabel, formatCurrency, timeAgo, jobEstadoLabel, jobEstadoBadge, urgencyDotColor, urgencyTextColor } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import ReviewModal from '@/shared/components/ReviewModal.vue'
import JobStatusStepper from '@/modules/jobs/components/JobStatusStepper.vue'
import SortQuotesModal from '@/modules/jobs/components/SortQuotesModal.vue'
import CancelJobModal from '@/modules/jobs/components/CancelJobModal.vue'
import type { QuoteSort } from '@/modules/jobs/components/SortQuotesModal.vue'
import ReportJobModal from '@/modules/jobs/components/ReportJobModal.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const accepting = ref<string | null>(null)
const paying = ref(false)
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
  router.replace('/client/report-sent')
}

// El cliente CONFIRMA la finalización (el profesional es quien finaliza con fotos)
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

// Cancelar en proceso: requiere haber denunciado antes (causa)
async function requestCancel() {
  const j = job.value
  if (!j || !auth.user?.id) return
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
const expandedQuote = ref<string | null>(null)
function toggleQuote(id: string) {
  expandedQuote.value = expandedQuote.value === id ? null : id
}

const isDirect = computed(() => job.value?.is_direct === true)
// El profesional ya finalizó (subió las fotos del "después"): recién ahí el cliente puede confirmar
const proFinalized = computed(() => (job.value?.completion_photos?.length ?? 0) > 0)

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
  // Solo el cliente dueño del trabajo puede ver este detalle
  if (!loaded || loaded.client_id !== auth.user?.id) {
    toast.error('No tenés acceso a este trabajo.')
    router.replace('/client/jobs')
    return
  }
  await checkExistingReview()
})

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
    return list.sort((a, b) => ((b.professional as any)?.rating_avg ?? 0) - ((a.professional as any)?.rating_avg ?? 0))
  }
  // relevancia: boosted primero, luego rating
  return list.sort((a, b) => {
    const aBoost = isBoosted(a) ? 1 : 0
    const bBoost = isBoosted(b) ? 1 : 0
    if (bBoost !== aBoost) return bBoost - aBoost
    return ((b.professional as any)?.rating_avg ?? 0) - ((a.professional as any)?.rating_avg ?? 0)
  })
})

const acceptedQuote = computed(() =>
  job.value?.quotes?.find(q => q.id === job.value?.accepted_quote_id)
)

function isBoosted(quote: any): boolean {
  const until = quote.professional?.boosted_until
  return !!until && new Date(until) > new Date()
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
    // Solicitud directa: aceptar deja el trabajo "aceptado" a la espera del pago,
    // todavía SIN habilitar el chat.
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

    // Trabajo público: aceptar arranca el trabajo y abre el chat
    const { error } = await supabase
      .from('jobs')
      .update({ status: 'in_progress', selected_professional_id: professionalId, accepted_quote_id: quoteId })
      .eq('id', job.value.id)
    if (error) throw new Error(error.message)

    await supabase.from('job_quotes').update({ status: 'rejected' }).eq('job_id', job.value.id).neq('id', quoteId)
    await supabase.from('job_quotes').update({ status: 'accepted' }).eq('id', quoteId)

    const { error: convError } = await supabase.from('conversations').insert({
      job_id: job.value.id,
      client_id: auth.user!.id,
      professional_id: professionalId
    })
    if (convError) console.error('Conv error:', convError)

    toast.success('¡Presupuesto aceptado! Ya podés chatear con el profesional.')
    await jobsStore.fetchJob(props.id)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al aceptar')
  } finally {
    accepting.value = null
  }
}

// Pago SIMULADO (sin MercadoPago todavía): aprueba el pago, arranca el trabajo y abre el chat
async function payAndStart() {
  if (!job.value || !job.value.selected_professional_id) return
  paying.value = true
  try {
    const { error } = await supabase
      .from('jobs')
      .update({ status: 'in_progress' })
      .eq('id', job.value.id)
    if (error) throw new Error(error.message)

    const { error: convError } = await supabase.from('conversations').insert({
      job_id: job.value.id,
      client_id: auth.user!.id,
      professional_id: job.value.selected_professional_id
    })
    if (convError) console.error('Conv error:', convError)

    toast.success('✅ Pago aprobado (simulado). ¡Ya podés chatear!')
    await jobsStore.fetchJob(props.id)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al procesar el pago')
  } finally {
    paying.value = false
  }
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
  <div class="px-4 py-5">
    <button class="inline-flex items-center gap-1 bg-terracota hover:bg-terracota-dark text-white text-sm font-semibold px-3.5 py-1.5 rounded-full active:scale-95 transition-all mb-4" @click="router.back()">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      Volver
    </button>

    <AppSpinner v-if="jobsStore.loading && !job" class="py-16" />

    <template v-else-if="job">
      <!-- Card del trabajo -->
      <div class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] mb-5">
        <!-- Badges: rubro · urgencia · estado -->
        <div class="flex items-center gap-2 flex-wrap mb-3">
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

        <h1 class="text-lg font-bold text-dark leading-snug mb-1">{{ job.title }}</h1>
        <p class="text-xs text-azul-medio mb-3">
          {{ [job.city, job.province].filter(Boolean).join(', ') }} · Hace {{ timeAgo(job.created_at) }} · {{ job.quotes?.length ?? 0 }} presupuestos
        </p>

        <!-- Stepper -->
        <JobStatusStepper :status="job.status" class="mb-4" />

        <!-- Detalles -->
        <h2 class="text-sm font-semibold text-azul-acero mb-1">Detalles del trabajo</h2>
        <p class="text-sm text-dark leading-relaxed">{{ job.description }}</p>

        <!-- Fotos -->
        <template v-if="job.photos?.length">
          <h2 class="text-sm font-semibold text-azul-acero mt-4 mb-2">Fotos del trabajo</h2>
          <div class="flex gap-2 overflow-x-auto scrollbar-hide">
            <a
              v-for="(url, i) in job.photos"
              :key="i"
              :href="url"
              target="_blank"
              class="block w-28 h-28 rounded-xl overflow-hidden border border-azul-medio/15 shrink-0"
            >
              <img :src="url" class="w-full h-full object-cover" alt="" />
            </a>
          </div>
        </template>
      </div>

      <!-- Cancelar trabajo (mientras espera presupuestos) -->
      <button
        v-if="job.status === 'open' || job.status === 'quoted'"
        class="w-full mb-5 border border-terracota text-terracota font-semibold py-3 rounded-xl active:scale-[0.99] transition-transform hover:bg-terracota/5"
        @click="showCancelModal = true"
      >
        ✕ Cancelar trabajo
      </button>

      <!-- En progreso -->
      <template v-if="job.status === 'in_progress'">
        <!-- Confirmar finalización (habilitado recién cuando el profesional finalizó) -->
        <button
          class="w-full bg-amarillo hover:bg-amarillo-dark disabled:opacity-40 disabled:cursor-not-allowed text-dark font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="confirming || !proFinalized"
          @click="confirmarFinalizacion"
        >
          <svg v-if="confirming" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Confirmar finalización del trabajo
        </button>
        <p v-if="!proFinalized" class="text-xs text-azul-medio text-center mt-1.5">
          Esperando que el profesional finalice el trabajo.
        </p>

        <!-- Ir al chat -->
        <button
          class="w-full mt-3 bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] inline-flex items-center justify-center gap-2"
          @click="router.push('/client/chat')"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
          Ir al chat con el profesional
        </button>

        <!-- Denunciar + Cancelar -->
        <div class="flex gap-3 mt-3 mb-4">
          <button
            class="flex-1 inline-flex items-center justify-center gap-1.5 border border-terracota text-terracota text-sm font-semibold py-3 rounded-xl transition-colors active:scale-[0.99] hover:bg-terracota/5"
            @click="showReportModal = true"
          >
            🚩 Denunciar al profesional
          </button>
          <button
            class="flex-1 inline-flex items-center justify-center gap-1.5 bg-terracota hover:bg-terracota-dark text-white text-sm font-semibold py-3 rounded-xl transition-colors active:scale-[0.99]"
            @click="requestCancel"
          >
            ✕ Cancelar trabajo
          </button>
        </div>
      </template>

      <!-- Completado -->
      <template v-if="job.status === 'completed'">
        <AppCard class="mb-4 border-l-4 border-green-400">
          <p class="font-semibold text-green-700 mb-2">✅ Trabajo completado</p>
          <div v-if="existingReview" class="mt-2 p-3 bg-crema rounded-lg">
            <p class="text-xs text-azul-medio mb-1">Tu calificación</p>
            <div class="flex gap-0.5">
              <span v-for="n in 5" :key="n" :class="n <= existingReview.rating ? 'text-amarillo' : 'text-azul-medio/20'" class="text-lg">★</span>
            </div>
            <p v-if="existingReview.comment" class="text-xs text-azul-medio mt-1 italic">"{{ existingReview.comment }}"</p>
          </div>
          <AppButton v-else full @click="showReviewModal = true">⭐ Calificar al profesional</AppButton>
        </AppCard>
      </template>

      <!-- Aceptado (solicitud directa): pendiente de pago -->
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
            class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
            :disabled="paying"
            @click="payAndStart"
          >
            <svg v-if="paying" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            💳 Pagar presupuesto (simulado)
          </button>
          <p class="text-[10px] text-azul-medio/60 mt-2 text-center">
            El pago real con MercadoPago se integrará próximamente.
          </p>
        </AppCard>
      </template>

      <!-- Presupuestos -->
      <template v-if="job.status === 'open' || job.status === 'quoted'">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-base font-bold text-dark">
            {{ isDirect ? 'Respuesta del profesional' : 'Presupuestos' }}
          </h2>
          <button
            v-if="!isDirect && pendingQuotes.length > 1"
            class="inline-flex items-center gap-1.5 bg-azul-acero text-white text-xs font-semibold px-3 py-1.5 rounded-full active:scale-95 transition-transform"
            @click="showSortModal = true"
          >
            Ordenar por
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M7 4l-3 3M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3" /></svg>
          </button>
        </div>

        <div v-if="!pendingQuotes.length" class="text-center py-10 text-azul-medio text-sm bg-crema/60 rounded-xl">
          {{ isDirect
            ? 'Esperando que el profesional responda tu solicitud.'
            : 'Todavía no recibiste presupuestos. Los profesionales te contactarán pronto.' }}
        </div>

        <div v-else class="flex flex-col gap-3">
          <div
            v-for="quote in pendingQuotes"
            :key="quote.id"
            class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)]"
          >
            <!-- Badges -->
            <div v-if="isBoosted(quote) || isRecommended(quote)" class="flex gap-2 mb-3">
              <span v-if="isBoosted(quote)" class="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amarillo/15 text-amarillo-dark">⚡ Destacado</span>
              <span v-if="isRecommended(quote)" class="text-[10px] font-bold px-2.5 py-1 rounded-full bg-green-100 text-green-700">✓ Recomendado</span>
            </div>

            <!-- Cabecera: profesional + precio -->
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3 flex-1 min-w-0">
                <div class="w-11 h-11 rounded-full bg-terracota/15 flex items-center justify-center font-bold text-terracota shrink-0">
                  {{ quote.professional?.full_name?.charAt(0) }}
                </div>
                <div class="min-w-0">
                  <p class="font-bold text-dark text-sm leading-tight truncate">{{ quote.professional?.full_name }}</p>
                  <div class="flex items-center gap-1.5 text-xs text-azul-medio mt-0.5 flex-wrap">
                    <span class="text-amarillo">★</span>
                    <span class="font-medium text-dark">{{ Number(quote.professional?.rating_avg ?? 0).toFixed(1) }}</span>
                    <span class="text-azul-medio/60">({{ (quote.professional as any)?.rating_count ?? 0 }})</span>
                    <template v-if="distanceOf(quote) != null">
                      <span class="text-azul-medio/40">·</span>
                      <span>a {{ distanceOf(quote)! < 1 ? '<1' : distanceOf(quote)!.toFixed(1) }} km</span>
                    </template>
                    <template v-if="quote.estimated_start_date">
                      <span class="text-azul-medio/40">·</span>
                      <span>Llega {{ quote.estimated_start_date }}</span>
                    </template>
                  </div>
                </div>
              </div>
              <p class="text-lg font-bold text-azul-acero shrink-0">{{ formatCurrency(quote.amount) }}</p>
            </div>

            <!-- Footer: acción + chevron -->
            <div class="flex items-center justify-between gap-2 mt-4">
              <!-- Público: ver perfil (lleva el presupuesto activo) -->
              <button
                v-if="!isDirect"
                class="flex-1 py-2.5 rounded-xl bg-azul-acero hover:bg-azul-acero-dark text-white text-sm font-semibold active:scale-[0.99] transition-all"
                @click="verPerfil(quote)"
              >
                Ver perfil
              </button>
              <!-- Directo: aceptar -->
              <button
                v-else
                class="flex-1 py-2.5 rounded-xl bg-azul-acero hover:bg-azul-acero-dark text-white text-sm font-semibold active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                :disabled="accepting === quote.id"
                @click="acceptQuote(quote.id, quote.professional_id)"
              >
                <svg v-if="accepting === quote.id" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Aceptar
              </button>

              <!-- Chevron: despliega el mensaje del profesional -->
              <button
                v-if="quote.message"
                class="text-azul-medio/50 active:scale-90 transition-transform p-1 shrink-0"
                @click="toggleQuote(quote.id)"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" :class="expandedQuote === quote.id ? 'rotate-180' : ''">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            </div>

            <!-- Expandido: mensaje del profesional -->
            <div v-if="quote.message && expandedQuote === quote.id" class="mt-3 pt-3 border-t border-azul-medio/10">
              <p class="text-sm text-azul-medio leading-relaxed">"{{ quote.message }}"</p>
            </div>
          </div>
        </div>
        
      </template>
    </template>

    <!-- Modal de review -->
    <ReviewModal
      v-if="showReviewModal && job?.selected_professional_id"
      :professional-name="acceptedQuote?.professional?.full_name ?? 'el profesional'"
      :loading="submittingReview"
      @submit="submitReview"
      @skip="showReviewModal = false"
    />

    <!-- Modal de cancelar -->
    <CancelJobModal
      v-if="showCancelModal && job"
      :job="job"
      :reasons="['Ya resolví el problema', 'Me equivoqué al publicar', 'Prefiero resolverlo de otra forma', 'Otro']"
      @close="showCancelModal = false"
      @cancelled="onCancelled"
    />

    <!-- Modal de reportar -->
    <ReportJobModal
      v-if="showReportModal && job"
      :job="job"
      @close="showReportModal = false"
      @sent="onReported"
    />

    <!-- Modal ordenar por -->
    <SortQuotesModal
      v-if="showSortModal"
      :initial="sortBy"
      @close="showSortModal = false"
      @apply="(s) => { sortBy = s; showSortModal = false }"
    />
  </div>
</template>
