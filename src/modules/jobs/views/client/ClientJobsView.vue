<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { urgencyLabel, timeAgo, jobEstadoLabel, jobEstadoBadge, urgencyDotColor, urgencyTextColor, quotesCountLabel } from '@/shared/utils/formatters'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobStatusStepper from '@/modules/jobs/components/JobStatusStepper.vue'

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

// "Solicitudes" muestra solo lo que todavía busca profesional. Cuando el cliente
// acepta un presupuesto, el trabajo pasa a "En curso" (ClientInProgressView).
type Filtro = 'todos' | 'con_presupuestos' | 'sin_presupuestos'
const filtro = ref<Filtro>('todos')
const showFilters = ref(false)

const filtros: { key: Filtro; label: string }[] = [
  { key: 'todos', label: 'Todas' },
  { key: 'con_presupuestos', label: 'Con presupuestos' },
  { key: 'sin_presupuestos', label: 'Sin presupuestos' }
]

onMounted(() => {
  if (auth.user?.id) jobs.fetchClientJobs(auth.user.id)
})

function pendingCount(job: any): number {
  return (job.quotes ?? []).filter((q: any) => q.status === 'pending').length
}

// Solicitudes activas: todavía sin profesional elegido
const requests = computed(() => jobs.jobs.filter(j => ['open', 'quoted'].includes(j.status)))
// Trabajos que ya pasaron a "En curso" (en proceso, finalizados o cancelados)
const hasJobsInProgressSection = computed(() => jobs.jobs.length > requests.value.length)

function matchesFiltro(job: any): boolean {
  switch (filtro.value) {
    case 'con_presupuestos': return pendingCount(job) > 0
    case 'sin_presupuestos': return pendingCount(job) === 0
    default: return true
  }
}

const visibleJobs = computed(() => requests.value.filter(matchesFiltro))

const expandedId = ref<string | null>(null)
function toggle(id: string) {
  expandedId.value = expandedId.value === id ? null : id
}

const draftFiltro = ref<Filtro>('todos')
function openFilters() {
  draftFiltro.value = filtro.value
  showFilters.value = true
}
function applyFilters() {
  filtro.value = draftFiltro.value
  showFilters.value = false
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
        <div v-if="requests.length" class="flex justify-end mb-4">
          <button
            class="inline-flex items-center gap-1.5 bg-azul-acero text-white text-sm font-semibold px-3.5 py-1.5 rounded-full active:scale-95 transition-transform"
            @click="openFilters"
          >
            {{ filtros.find(f => f.key === filtro)?.label }}
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
            </svg>
          </button>
        </div>

      <AppSpinner v-if="jobs.loading" class="py-12" />

      <!-- Sin solicitudes activas (los demás trabajos están en "En curso") -->
      <div v-else-if="!requests.length" class="text-center py-16 px-6">
        <p class="text-sm text-azul-medio">No tenés solicitudes esperando presupuestos.</p>
        <button
          v-if="hasJobsInProgressSection"
          class="mt-3 text-sm font-semibold text-azul-acero hover:underline"
          @click="router.push('/client/in-progress')"
        >
          Ver tus trabajos en curso →
        </button>
      </div>

      <div v-else-if="!visibleJobs.length" class="text-center py-16 text-azul-medio text-sm">
        No hay solicitudes con este filtro.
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
            {{ [job.city, job.province].filter(Boolean).join(', ') }} · Hace {{ timeAgo(job.created_at) }} · {{ quotesCountLabel(pendingCount(job)) }}
          </p>

          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <button
                class="px-4 py-2 rounded-xl border border-azul-acero text-azul-acero text-sm font-semibold active:scale-95 transition-transform hover:bg-azul-acero/5"
                @click="router.push(`/client/jobs/${job.id}`)"
              >
                Ver estado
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
    <!-- Modal de filtros (cajonera) -->
    <Teleport to="body">
      <div
        v-if="showFilters"
        class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm"
        @click.self="showFilters = false"
      >
        <div class="w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-8">
          <div class="flex items-center justify-between mb-5">
            <h2 class="text-lg font-bold text-dark">Filtrar solicitudes</h2>
            <button class="text-terracota" @click="showFilters = false">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          </div>

          <p class="text-sm font-semibold text-dark mb-2">Presupuestos recibidos</p>
          <div class="flex flex-wrap gap-2 mb-6">
            <button
              v-for="f in filtros"
              :key="f.key"
              type="button"
              class="px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all"
              :class="draftFiltro === f.key ? 'bg-azul-acero border-azul-acero text-white' : 'bg-white border-azul-medio/25 text-azul-medio'"
              @click="draftFiltro = f.key"
            >
              {{ f.label }}
            </button>
          </div>

          <div class="flex gap-3">
            <button
              class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3 rounded-xl transition-colors active:scale-[0.99]"
              @click="applyFilters"
            >
              Aplicar filtros
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
