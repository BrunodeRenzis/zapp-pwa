<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import { urgencyLabel, urgencyColor, jobStatusLabel, jobStatusColor, formatCurrency, timeAgo } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppBadge from '@/shared/components/AppBadge.vue'
import ReviewModal from '@/shared/components/ReviewModal.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const accepting = ref<string | null>(null)
const completing = ref(false)
const showReviewModal = ref(false)
const submittingReview = ref(false)
const existingReview = ref<{ rating: number; comment: string | null } | null>(null)

onMounted(async () => {
  await jobsStore.fetchJob(props.id)
  await checkExistingReview()
})

const job = computed(() => jobsStore.currentJob)

const pendingQuotes = computed(() =>
  [...(job.value?.quotes?.filter(q => q.status === 'pending') ?? [])]
    .sort((a, b) => {
      const aBoost = isBoosted(a) ? 1 : 0
      const bBoost = isBoosted(b) ? 1 : 0
      if (bBoost !== aBoost) return bBoost - aBoost
      return ((b.professional as any)?.rating_avg ?? 0) - ((a.professional as any)?.rating_avg ?? 0)
    })
)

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

async function completeJob() {
  if (!job.value) return
  completing.value = true
  try {
    const { error } = await supabase
      .from('jobs')
      .update({ status: 'completed' })
      .eq('id', job.value.id)
    if (error) throw new Error(error.message)
    await jobsStore.fetchJob(props.id)
    showReviewModal.value = true
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al completar el trabajo')
  } finally {
    completing.value = false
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
  <div class="px-4 py-6">
    <button class="flex items-center gap-1 text-azul-medio text-sm mb-5" @click="router.back()">
      ← Volver
    </button>

    <AppSpinner v-if="jobsStore.loading && !job" class="py-16" />

    <template v-else-if="job">
      <div class="flex items-start justify-between gap-2 mb-4">
        <h1 class="text-xl font-bold text-dark leading-tight flex-1">{{ job.title }}</h1>
        <span :class="['text-xs px-2.5 py-1 rounded-full font-semibold shrink-0', jobStatusColor(job.status)]">
          {{ jobStatusLabel(job.status) }}
        </span>
      </div>

      <AppCard class="mb-4">
        <div class="flex items-center gap-2 mb-3">
          <AppBadge color="azul-gris">{{ job.category?.name }}</AppBadge>
          <span :class="['text-xs px-2 py-0.5 rounded-full', urgencyColor(job.urgency)]">{{ urgencyLabel(job.urgency) }}</span>
        </div>
        <p class="text-sm text-dark leading-relaxed mb-3">{{ job.description }}</p>
        <div class="flex items-center gap-1 text-xs text-azul-medio">
          <span>📍</span>
          <span>{{ [job.address, job.city, job.province].filter(Boolean).join(', ') }}</span>
        </div>
        <p class="text-xs text-azul-medio/60 mt-2">{{ timeAgo(job.created_at) }}</p>
      </AppCard>

      <!-- En progreso -->
      <template v-if="job.status === 'in_progress'">
        <AppCard class="mb-4">
          <div class="flex items-center gap-2 text-green-600 font-semibold mb-3">
            <span>✓</span> Trabajo en curso
          </div>
          <AppButton variant="secondary" full class="mb-2" @click="router.push('/client/chat')">
            💬 Ir al chat con el profesional
          </AppButton>
          <AppButton
            variant="ghost"
            full
            :loading="completing"
            @click="completeJob"
          >
            ✅ Marcar como completado
          </AppButton>
        </AppCard>
      </template>

      <!-- Completado -->
      <template v-if="job.status === 'completed'">
        <AppCard class="mb-4 border-l-4 border-green-400">
          <p class="font-semibold text-green-700 mb-2">✅ Trabajo completado</p>

          <!-- Ya calificado -->
          <div v-if="existingReview" class="mt-2 p-3 bg-crema rounded-lg">
            <p class="text-xs text-azul-medio mb-1">Tu calificación</p>
            <div class="flex gap-0.5">
              <span
                v-for="n in 5"
                :key="n"
                :class="n <= existingReview.rating ? 'text-amarillo' : 'text-azul-medio/20'"
                class="text-lg"
              >★</span>
            </div>
            <p v-if="existingReview.comment" class="text-xs text-azul-medio mt-1 italic">
              "{{ existingReview.comment }}"
            </p>
          </div>

          <!-- Pendiente de calificar -->
          <AppButton v-else full @click="showReviewModal = true">
            ⭐ Calificar al profesional
          </AppButton>
        </AppCard>
      </template>

      <!-- Presupuestos pendientes -->
      <template v-if="job.status !== 'in_progress' && job.status !== 'completed' && job.status !== 'cancelled'">
        <h2 class="text-base font-semibold text-dark mb-3">
          Presupuestos recibidos
          <span class="text-azul-medio font-normal text-sm ml-1">({{ pendingQuotes.length }})</span>
        </h2>

        <div v-if="!pendingQuotes.length" class="text-center py-8 text-azul-medio text-sm">
          Todavía no recibiste presupuestos. Los profesionales te contactarán pronto.
        </div>

        <div v-else class="flex flex-col gap-3 mb-4">
          <AppCard v-for="quote in pendingQuotes" :key="quote.id">
            <!-- Badges de posicionamiento -->
            <div v-if="isBoosted(quote) || isRecommended(quote)" class="flex gap-2 mb-2">
              <span v-if="isBoosted(quote)" class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amarillo/15 text-amarillo-dark">
                ⚡ Destacado
              </span>
              <span v-if="isRecommended(quote)" class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                ✓ Recomendado
              </span>
            </div>

            <div class="flex items-start gap-3">
              <button
                type="button"
                class="w-10 h-10 rounded-full bg-terracota/15 flex items-center justify-center font-bold text-terracota shrink-0 active:scale-95 transition-transform"
                @click="router.push(`/client/professionals/${quote.professional_id}`)"
              >
                {{ quote.professional?.full_name?.charAt(0) }}
              </button>
              <div class="flex-1 min-w-0">
                <button
                  type="button"
                  class="font-semibold text-dark text-sm hover:text-azul-acero transition-colors text-left"
                  @click="router.push(`/client/professionals/${quote.professional_id}`)"
                >
                  {{ quote.professional?.full_name }}
                </button>
                <p class="text-xs text-azul-medio">{{ quote.professional?.professional_title }}</p>
                <div class="flex items-center gap-1 text-xs mt-0.5">
                  <span class="text-amarillo">⭐</span>
                  <span class="text-azul-medio">
                    {{ Number(quote.professional?.rating_avg ?? 0).toFixed(1) }}
                    <span class="text-azul-medio/60">({{ (quote.professional as any)?.rating_count ?? 0 }})</span>
                  </span>
                </div>
              </div>
              <p class="text-lg font-bold text-azul-acero">{{ formatCurrency(quote.amount) }}</p>
            </div>

            <div v-if="quote.message" class="mt-3 text-sm text-azul-medio bg-crema rounded-lg p-3">
              {{ quote.message }}
            </div>
            <div class="flex items-center gap-3 mt-3 text-xs text-azul-medio">
              <span v-if="quote.estimated_start_date">🗓 {{ quote.estimated_start_date }}</span>
              <span v-if="quote.estimated_duration">⏱ {{ quote.estimated_duration }}</span>
            </div>
            <AppButton
              class="mt-3"
              full
              :loading="accepting === quote.id"
              @click="acceptQuote(quote.id, quote.professional_id)"
            >
              Aceptar presupuesto
            </AppButton>
          </AppCard>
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
  </div>
</template>
