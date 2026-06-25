<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { urgencyLabel, timeAgo, jobEstadoLabel, jobEstadoBadge, urgencyDotColor, urgencyTextColor } from '@/shared/utils/formatters'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobStatusStepper from '@/modules/jobs/components/JobStatusStepper.vue'
import CancelJobModal from '@/modules/jobs/components/CancelJobModal.vue'
import { useToast } from '@/shared/composables/useToast'
import type { Job } from '@/types/database'

const router = useRouter()
const jobs = useJobsStore()
const auth = useAuthStore()
const { gate } = usePremiumGate()

// Límite de trabajos activos según el plan
const activeCount = computed(() =>
  jobs.jobs.filter(j => ['open', 'quoted', 'accepted', 'in_progress'].includes(j.status)).length
)
const maxJobs = computed(() => auth.planLimits.max_active_jobs)

function goToCreate() {
  if (activeCount.value >= maxJobs.value) {
    gate(`Alcanzaste el límite de ${maxJobs.value} trabajos activos del plan gratuito. Con Premium podés publicar sin límites.`)
    return
  }
  router.push('/client/jobs/create')
}

type Filtro = 'todos' | 'pendiente' | 'en_proceso' | 'finalizado' | 'cancelado'
const filtro = ref<Filtro>('todos')
const showFilters = ref(false)

const filtros: { key: Filtro; label: string }[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'pendiente', label: 'Pendientes' },
  { key: 'en_proceso', label: 'En proceso' },
  { key: 'finalizado', label: 'Finalizados' },
  { key: 'cancelado', label: 'Cancelados' }
]

onMounted(() => {
  if (auth.user?.id) jobs.fetchClientJobs(auth.user.id)
})

function matchesFiltro(status: string): boolean {
  switch (filtro.value) {
    case 'pendiente': return ['open', 'quoted'].includes(status)
    case 'en_proceso': return ['accepted', 'in_progress'].includes(status)
    case 'finalizado': return status === 'completed'
    case 'cancelado': return status === 'cancelled'
    default: return true
  }
}

const visibleJobs = computed(() => jobs.jobs.filter(j => matchesFiltro(j.status)))

function pendingCount(job: any): number {
  return (job.quotes ?? []).filter((q: any) => q.status === 'pending').length
}

const expandedId = ref<string | null>(null)
function toggle(id: string) {
  expandedId.value = expandedId.value === id ? null : id
}

function selectFiltro(f: Filtro) {
  filtro.value = f
  showFilters.value = false
}

const toast = useToast()
const cancelTarget = ref<Job | null>(null)

function canCancel(status: string): boolean {
  return ['open', 'quoted'].includes(status)
}

async function onCancelled() {
  cancelTarget.value = null
  toast.success('Trabajo cancelado')
  if (auth.user?.id) await jobs.fetchClientJobs(auth.user.id)
}
</script>

<template>
  <div class="relative min-h-full">
    <!-- Empty state global -->
    <div
      v-if="!jobs.loading && !jobs.jobs.length"
      class="flex flex-col items-center justify-center px-8 text-center pt-24"
    >
      <div class="w-24 h-24 rounded-2xl border-2 border-dashed border-azul-medio/25 flex items-center justify-center mb-5">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="text-azul-medio/40">
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
      </div>
      <h2 class="text-lg font-bold text-dark mb-1.5">Todavía no publicaste nada</h2>
      <p class="text-sm text-azul-medio leading-relaxed max-w-xs mb-6">
        Contá tu inconveniente en un solo paso y recibí presupuestos de profesionales de tu zona.
      </p>
      <button
        class="inline-flex items-center gap-2 bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold px-5 py-3 rounded-xl transition-colors active:scale-95"
        @click="router.push('/client/jobs/create')"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
        Publicar un trabajo
      </button>
    </div>

    <!-- Lista -->
    <div v-else class="px-4 py-4">
      <!-- Filtros -->
      <div class="relative flex justify-end mb-4">
        <button
          class="inline-flex items-center gap-1.5 bg-azul-acero text-white text-sm font-semibold px-3.5 py-1.5 rounded-full active:scale-95 transition-transform"
          @click="showFilters = !showFilters"
        >
          {{ filtros.find(f => f.key === filtro)?.label }}
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
          </svg>
        </button>
        <div v-if="showFilters" class="absolute right-0 top-9 z-10 bg-white rounded-xl border border-azul-medio/15 shadow-lg py-1 w-44">
          <button
            v-for="f in filtros"
            :key="f.key"
            class="w-full text-left px-4 py-2 text-sm transition-colors"
            :class="filtro === f.key ? 'text-azul-acero font-semibold bg-azul-acero/5' : 'text-dark hover:bg-crema'"
            @click="selectFiltro(f.key)"
          >
            {{ f.label }}
          </button>
        </div>
      </div>

      <AppSpinner v-if="jobs.loading" class="py-12" />

      <div v-else-if="!visibleJobs.length" class="text-center py-16 text-azul-medio text-sm">
        No tenés trabajos en esta categoría.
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
            <span class="inline-flex items-center px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium text-dark">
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
            {{ [job.city, job.province].filter(Boolean).join(', ') }} · Hace {{ timeAgo(job.created_at) }} · {{ pendingCount(job) }} presupuestos
          </p>

          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <button
                class="px-4 py-2 rounded-xl border border-azul-acero text-azul-acero text-sm font-semibold active:scale-95 transition-transform hover:bg-azul-acero/5"
                @click="router.push(`/client/jobs/${job.id}`)"
              >
                Ver estado
              </button>
              <button
                v-if="canCancel(job.status)"
                class="px-4 py-2 rounded-xl border border-terracota text-terracota text-sm font-semibold active:scale-95 transition-transform hover:bg-terracota/5"
                @click="cancelTarget = job"
              >
                Cancelar
              </button>
            </div>
            <button class="text-azul-medio/50 active:scale-90 transition-transform p-1" @click="toggle(job.id)">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" :class="expandedId === job.id ? 'rotate-180' : ''">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </div>

          <!-- Expandido -->
          <div v-if="expandedId === job.id" class="mt-3 pt-3 border-t border-azul-medio/10">
            <JobStatusStepper :status="job.status" />
          </div>
        </div>
      </div>
    </div>

    <!-- FAB Publicar -->
    <div class="fixed inset-0 mx-auto w-full max-w-md pointer-events-none z-20">
      <button
        class="pointer-events-auto absolute bottom-20 right-4 w-14 h-14 rounded-full bg-amarillo hover:bg-amarillo-dark flex items-center justify-center shadow-lg active:scale-95 transition-all"
        aria-label="Publicar trabajo"
        @click="goToCreate"
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1E2A35" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </button>
    </div>
    <CancelJobModal
      v-if="cancelTarget"
      :job="cancelTarget"
      :reasons="['Ya resolví el problema', 'Me equivoqué al publicar', 'Prefiero resolverlo de otra forma', 'Otro']"
      @close="cancelTarget = null"
      @cancelled="onCancelled"
    />
  </div>
</template>
