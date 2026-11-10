<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted, useId } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { timeAgoShort } from '@/shared/utils/formatters'
import { supabase } from '@/lib/supabase'
import { clientJobProgress, type JobPersonInfo } from '@/modules/jobs/utils/jobProgress'
import type { Job } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobCard from '@/modules/jobs/components/JobCard.vue'
import JobOptionsSheet from '@/modules/jobs/components/JobOptionsSheet.vue'
import ReportJobModal from '@/modules/jobs/components/ReportJobModal.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import AppSegmented from '@/shared/components/AppSegmented.vue'

const router = useRouter()
const jobs = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

// "En curso" agrupa todo lo que pasa después de elegir profesional.
// Lo que todavía espera presupuestos vive en "Solicitudes" (ClientJobsView).
type SubTab = 'en_proceso' | 'finalizado' | 'cancelado'
const subTab = ref<SubTab>('en_proceso')

// Cancelación
const cancelTarget = ref<Job | null>(null)
// Título de la ventana, para que se anuncie como diálogo
const titleId = useId()
const cancelReason = ref('Ya no necesito el trabajo')
const cancelling = ref(false)
const reasons = [
  'Ya no necesito el trabajo',
  'Encontré otro profesional',
  'El profesional no responde',
  'Otro'
]

// Trabajos que el cliente ya calificó (para no pedirle que califique de nuevo)
const ratedJobs = ref(new Set<string>())
async function loadRated() {
  if (!auth.user?.id) return
  const { data } = await supabase.from('reviews').select('job_id').eq('reviewer_id', auth.user.id)
  ratedJobs.value = new Set((data ?? []).map((r: { job_id: string }) => r.job_id))
}

onMounted(() => {
  if (auth.user?.id) jobs.fetchClientJobs(auth.user.id)
  loadRated()
})

// Pago acreditado, trabajo finalizado por el profesional, cancelaciones, etc.
useLiveRefresh(
  () => [
    { table: 'jobs', filter: `client_id=eq.${auth.user?.id}` },
    { table: 'job_payments', filter: `client_id=eq.${auth.user?.id}` }
  ],
  async () => {
    if (!auth.user?.id) return
    await Promise.all([jobs.fetchClientJobs(auth.user.id, { silent: true }), loadRated()])
  }
)

const enProceso = computed(() => jobs.jobs.filter(j => ['accepted', 'in_progress'].includes(j.status)))
const finalizados = computed(() => jobs.jobs.filter(j => j.status === 'completed'))
const cancelados = computed(() => jobs.jobs.filter(j => j.status === 'cancelled'))
const visibleJobs = computed(() => {
  if (subTab.value === 'finalizado') return finalizados.value
  if (subTab.value === 'cancelado') return cancelados.value
  return enProceso.value
})
const subTabOptions = computed(() =>
  [
    { value: 'en_proceso', label: 'En proceso', count: enProceso.value.length },
    { value: 'finalizado', label: 'Finalizados', count: finalizados.value.length },
    { value: 'cancelado', label: 'Cancelados', count: cancelados.value.length }
  ].filter(o => o.value === 'en_proceso' || o.count > 0 || o.value === subTab.value)
)
const subTabModel = computed({
  get: () => subTab.value as string,
  set: (v: string) => { subTab.value = v as SubTab }
})

const EMPTY_MESSAGES: Record<SubTab, string> = {
  en_proceso: 'No tenés trabajos en proceso',
  finalizado: 'No tenés trabajos finalizados',
  cancelado: 'No tenés trabajos cancelados'
}

// Presupuesto elegido: de ahí salen el profesional y el monto de la tarjeta
function acceptedQuote(job: Job) {
  return job.quotes?.find(q => q.id === job.accepted_quote_id) ?? job.quotes?.find(q => q.status === 'accepted')
}

function personOf(job: Job): JobPersonInfo | null {
  const pro = (acceptedQuote(job) as any)?.professional
  if (!pro) return null
  return {
    name: pro.full_name ?? 'Profesional',
    avatarUrl: pro.avatar_url,
    rating: pro.rating_avg,
    ratingCount: pro.rating_count,
    role: 'Profesional'
  }
}

function proFirstName(job: Job): string {
  return personOf(job)?.name.split(' ')[0] ?? 'el profesional'
}

function progressOf(job: Job) {
  return clientJobProgress(job, { proName: personOf(job)?.name, rated: ratedJobs.value.has(job.id) })
}

const AMOUNT_NOTES: Partial<Record<Job['status'], string>> = {
  accepted: 'A pagar',
  in_progress: 'En garantía',
  completed: 'Pagado'
}

// El profesional ya finalizó: no se cancela, el problema se denuncia (ver supabase/sql/14)
const finishedByPro = (job: Job) => job.status === 'in_progress' && (job.completion_photos?.length ?? 0) > 0

// "Más opciones": denunciar o cancelar, fuera de la vista principal de la tarjeta
const moreTarget = ref<Job | null>(null)
const moreOptions = computed(() => {
  const job = moreTarget.value
  if (!job) return []
  return [
    { label: 'Denunciar al profesional', icon: 'flag' as const, tone: 'terracota' as const, onSelect: () => denunciar(job) },
    ...(finishedByPro(job) ? [] : [{ label: 'Cancelar trabajo', icon: 'x' as const, tone: 'rojo' as const, onSelect: () => openCancel(job) }])
  ]
})

async function openCancel(job: Job) {
  if (finishedByPro(job)) {
    toast.error('El profesional ya finalizó el trabajo. Si hay un problema, denuncialo y lo revisa el equipo.')
    return
  }
  // Un trabajo EN PROCESO solo se puede cancelar si antes se denunció (causa)
  if (job.status === 'in_progress') {
    const denunciado = job.selected_professional_id
      ? await jobs.hasReportedCounterpart(auth.user!.id, job.selected_professional_id)
      : false
    if (!denunciado) {
      toast.error('Para cancelar un trabajo en proceso primero tenés que denunciar al profesional. No se puede cancelar sin una causa.')
      denunciar(job)
      return
    }
  }
  cancelTarget.value = job
  cancelReason.value = 'Ya no necesito el trabajo'
}

async function confirmCancel() {
  if (!cancelTarget.value || !auth.user?.id) return
  cancelling.value = true
  try {
    await jobs.cancelJob(cancelTarget.value.id, cancelReason.value, auth.user.id)
    cancelTarget.value = null
    router.replace('/client/jobs/cancelled')
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al cancelar el trabajo')
  } finally {
    cancelling.value = false
  }
}

const reportTarget = ref<Job | null>(null)
function denunciar(job: Job) {
  reportTarget.value = job
}
function onReportSent() {
  reportTarget.value = null
  router.replace('/client/report-sent')
}
</script>

<template>
  <div class="px-4 py-4 min-h-full">
    <h1 class="sr-only">Trabajos en curso</h1>
    <!-- En proceso / Finalizados / Cancelados (las vacías no aparecen) -->
    <AppSegmented v-model="subTabModel" :options="subTabOptions" label="Estado de los trabajos" class="mb-5" />

    <AppSpinner v-if="jobs.loading" class="py-12" />

    <AppEmptyState v-else-if="!visibleJobs.length" icon="clock" :title="EMPTY_MESSAGES[subTab]" />

    <!-- Cards -->
    <div v-else class="flex flex-col gap-3">
      <JobCard
        v-for="job in visibleJobs"
        heading-tag="h2"
        :key="job.id"
        :to="`/client/jobs/${job.id}`"
        :title="job.title"
        :category-name="job.category?.name"
        :meta="[job.category?.name, timeAgoShort(job.created_at)]"
        :progress="progressOf(job)"
        :person="personOf(job)"
        :amount="acceptedQuote(job)?.amount ?? null"
        :amount-note="AMOUNT_NOTES[job.status]"
        :amount-note-icon="job.status === 'in_progress' ? 'shield' : undefined"
        :chat="job.status === 'in_progress' ? { to: `/client/chat?job=${job.id}`, label: `Chat con ${proFirstName(job)}` } : null"
        :show-more="job.status === 'accepted' || job.status === 'in_progress'"
        @more="moreTarget = job"
      />
    </div>

    <!-- Más opciones -->
    <JobOptionsSheet
      :open="!!moreTarget"
      :title="moreTarget?.title ?? ''"
      :options="moreOptions"
      @update:open="v => { if (!v) moreTarget = null }"
    />

    <!-- Modal cancelar -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="cancelTarget" class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" @click.self="cancelTarget = null">
          <Transition name="slide-up" appear>
            <div role="dialog" aria-modal="true" :aria-labelledby="titleId" class="w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-8">
              <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" aria-hidden="true" />
              <div class="flex items-center justify-between mb-3">
                <h2 :id="titleId" class="text-lg font-bold text-dark">Cancelar trabajo</h2>
                <button type="button" class="text-terracota" aria-label="Cerrar" @click="cancelTarget = null">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              </div>

              <div class="bg-terracota/10 border border-terracota/30 rounded-xl px-3.5 py-2.5 mb-4">
                <p class="flex gap-2 text-xs text-terracota leading-relaxed">
                  <AppIcon name="alert-triangle" :size="16" class="mt-px" />
<span>Cancelar podría afectar tu reputación. Si ya pagaste, el reembolso se procesa por MercadoPago.</span>
                </p>
              </div>

              <p :id="`${titleId}-motivo`" class="text-sm font-medium text-azul-gris mb-2">Motivo de la cancelación</p>
              <div class="flex flex-col gap-2 mb-5" role="radiogroup" :aria-labelledby="`${titleId}-motivo`">
                <button
                  v-for="r in reasons"
                  :key="r"
                  type="button"
                  role="radio"
                  :aria-checked="cancelReason === r"
                  class="flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm text-left transition-colors"
                  :class="cancelReason === r ? 'border-terracota bg-terracota/5 text-dark font-medium' : 'border-azul-medio/20 text-azul-medio'"
                  @click="cancelReason = r"
                >
                  {{ r }}
                  <span class="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center" :class="cancelReason === r ? 'border-terracota' : 'border-azul-medio/30'">
                    <span v-if="cancelReason === r" class="w-2 h-2 rounded-full bg-terracota" />
                  </span>
                </button>
              </div>

              <button
                class="w-full bg-terracota hover:bg-terracota-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
                :disabled="cancelling"
                @click="confirmCancel"
              >
                <svg v-if="cancelling" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Cancelar trabajo
              </button>
            </div>
          </Transition>
        </div>
      </Transition>
    </Teleport>

    <!-- Modal denunciar -->
    <ReportJobModal
      v-if="reportTarget"
      :job="reportTarget"
      @close="reportTarget = null"
      @sent="onReportSent"
    />
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.slide-up-enter-active { transition: transform 0.25s ease-out; }
.slide-up-enter-from { transform: translateY(100%); }
</style>
