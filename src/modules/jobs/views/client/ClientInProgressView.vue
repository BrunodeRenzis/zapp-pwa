<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { urgencyLabel, timeAgo, jobEstadoLabel, jobEstadoBadge, urgencyDotColor, urgencyTextColor } from '@/shared/utils/formatters'
import type { Job } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobStatusStepper from '@/modules/jobs/components/JobStatusStepper.vue'
import ReportJobModal from '@/modules/jobs/components/ReportJobModal.vue'

const router = useRouter()
const jobs = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

// "En curso" agrupa todo lo que pasa después de elegir profesional.
// Lo que todavía espera presupuestos vive en "Solicitudes" (ClientJobsView).
type SubTab = 'en_proceso' | 'finalizado' | 'cancelado'
const subTab = ref<SubTab>('en_proceso')
const expandedId = ref<string | null>(null)

// Cancelación
const cancelTarget = ref<Job | null>(null)
const cancelReason = ref('Ya no necesito el trabajo')
const cancelling = ref(false)
const reasons = [
  'Ya no necesito el trabajo',
  'Encontré otro profesional',
  'El profesional no responde',
  'Otro'
]

onMounted(() => {
  if (auth.user?.id) jobs.fetchClientJobs(auth.user.id)
})

const enProceso = computed(() => jobs.jobs.filter(j => ['accepted', 'in_progress'].includes(j.status)))
const finalizados = computed(() => jobs.jobs.filter(j => j.status === 'completed'))
const cancelados = computed(() => jobs.jobs.filter(j => j.status === 'cancelled'))
const visibleJobs = computed(() => {
  if (subTab.value === 'finalizado') return finalizados.value
  if (subTab.value === 'cancelado') return cancelados.value
  return enProceso.value
})
const EMPTY_MESSAGES: Record<SubTab, string> = {
  en_proceso: 'No tenés trabajos en proceso.',
  finalizado: 'No tenés trabajos finalizados.',
  cancelado: 'No tenés trabajos cancelados.'
}

function toggle(id: string) {
  expandedId.value = expandedId.value === id ? null : id
}

async function openCancel(job: Job) {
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
    <!-- Sub-tabs -->
    <div class="flex items-center gap-2 mb-5">
      <button
        class="px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all"
        :class="subTab === 'en_proceso' ? 'bg-azul-acero text-white' : 'bg-white border border-azul-medio/20 text-dark'"
        @click="subTab = 'en_proceso'"
      >
        En proceso<span v-if="enProceso.length"> · {{ enProceso.length }}</span>
      </button>
      <button
        v-if="finalizados.length"
        class="px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all"
        :class="subTab === 'finalizado' ? 'bg-azul-acero text-white' : 'bg-white border border-azul-medio/20 text-dark'"
        @click="subTab = 'finalizado'"
      >
        Finalizado<span v-if="finalizados.length"> · {{ finalizados.length }}</span>
      </button>
      <button
        v-if="cancelados.length"
        class="px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all"
        :class="subTab === 'cancelado' ? 'bg-azul-acero text-white' : 'bg-white border border-azul-medio/20 text-dark'"
        @click="subTab = 'cancelado'"
      >
        Cancelado<span> · {{ cancelados.length }}</span>
      </button>
    </div>

    <AppSpinner v-if="jobs.loading" class="py-12" />

    <div v-else-if="!visibleJobs.length" class="text-center py-16 text-azul-medio text-sm">
      {{ EMPTY_MESSAGES[subTab] }}
    </div>

    <!-- Cards -->
    <div v-else class="flex flex-col gap-3">
      <div
        v-for="job in visibleJobs"
        :key="job.id"
        class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)]"
      >
        <!-- Badges -->
        <div class="flex items-center gap-2 flex-wrap mb-2.5">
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

        <p class="font-bold text-dark text-[15px] leading-snug mb-1">{{ job.title }}</p>
        <p class="text-xs text-azul-medio mb-3">
          {{ [job.city, job.province].filter(Boolean).join(', ') }} · Hace {{ timeAgo(job.created_at) }}
        </p>

        <!-- Footer: Ver estado + chat/puntuar + chevron -->
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 flex-wrap">
            <button
              class="px-4 py-2 rounded-xl border border-azul-acero text-azul-acero text-sm font-semibold active:scale-95 transition-transform hover:bg-azul-acero/5"
              @click="router.push(`/client/jobs/${job.id}`)"
            >
              Ver estado
            </button>
            <button
              v-if="job.status === 'in_progress'"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-dark/40 text-dark text-sm font-semibold active:scale-95 transition-transform"
              @click="router.push('/client/chat')"
            >
              💬 Ir al chat
            </button>
            <!-- Aceptado pero sin pagar: el chat se habilita recién con el pago -->
            <button
              v-if="job.status === 'accepted' && job.accepted_quote_id"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-azul-acero hover:bg-azul-acero-dark text-white text-sm font-semibold active:scale-95 transition-all"
              @click="router.push(`/client/jobs/${job.id}/pay/${job.accepted_quote_id}`)"
            >
              💳 Pagar
            </button>
            <button
              v-if="job.status === 'completed'"
              class="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-semibold active:scale-95 transition-all"
              @click="router.push(`/client/jobs/${job.id}`)"
            >
              Puntuar al profesional
            </button>
          </div>
          <button class="text-azul-medio/50 active:scale-90 transition-transform p-1" @click="toggle(job.id)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" :class="expandedId === job.id ? 'rotate-180' : ''">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>

        <!-- Expandido: stepper + acciones -->
        <div v-if="expandedId === job.id" class="mt-3 pt-3 border-t border-azul-medio/10">
          <JobStatusStepper :status="job.status" :class="(job.status === 'in_progress' || job.status === 'accepted') ? 'mb-3' : ''" />
          <div v-if="job.status === 'in_progress' || job.status === 'accepted'" class="flex flex-wrap gap-2">
            <button
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-terracota text-terracota text-sm font-semibold active:scale-95 transition-transform"
              @click="denunciar(job)"
            >
              🚩 Denunciar
            </button>
            <button
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-terracota text-terracota text-sm font-semibold active:scale-95 transition-transform"
              @click="openCancel(job)"
            >
              ✕ Cancelar trabajo
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal cancelar -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="cancelTarget" class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" @click.self="cancelTarget = null">
          <Transition name="slide-up" appear>
            <div class="w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-8">
              <div class="flex items-center justify-between mb-3">
                <h2 class="text-lg font-bold text-dark">Cancelar trabajo</h2>
                <button class="text-terracota" @click="cancelTarget = null">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              </div>

              <div class="bg-terracota/10 border border-terracota/30 rounded-xl px-3.5 py-2.5 mb-4">
                <p class="text-xs text-terracota leading-relaxed">
                  ⚠️ Cancelar podría afectar tu reputación. Si ya pagaste, el reembolso se procesa por MercadoPago.
                </p>
              </div>

              <p class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio mb-2">Motivo de la cancelación</p>
              <div class="flex flex-col gap-2 mb-5">
                <button
                  v-for="r in reasons"
                  :key="r"
                  type="button"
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
                class="w-full bg-terracota hover:bg-terracota-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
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
