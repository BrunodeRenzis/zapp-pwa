<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { timeAgoShort } from '@/shared/utils/formatters'
import type { Job } from '@/types/database'
import { clientJobProgress } from '@/modules/jobs/utils/jobProgress'
import { usePremiumGate } from '@/shared/composables/usePremiumGate'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobCard from '@/modules/jobs/components/JobCard.vue'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import AppSegmented from '@/shared/components/AppSegmented.vue'

const router = useRouter()
const jobs = useJobsStore()
const auth = useAuthStore()
const { gate } = usePremiumGate()

// Límite de trabajos activos según el plan
const activeCount = computed(() =>
  jobs.jobs.filter(j => ['open', 'quoted', 'accepted', 'in_progress'].includes(j.status)).length
)
const maxJobs = computed(() => auth.planLimits.max_active_jobs)
const jobLimitReached = computed(() => activeCount.value >= maxJobs.value)

function goToCreate() {
  if (jobLimitReached.value) {
    gate(`Alcanzaste el límite de ${maxJobs.value} trabajos activos del plan gratuito. Con Premium podés publicar sin límites.`)
    return
  }
  router.push('/client/jobs/create')
}

// "Solicitudes" muestra solo lo que todavía busca profesional. Cuando el cliente
// acepta un presupuesto, el trabajo pasa a "En curso" (ClientInProgressView).
type Filtro = 'todos' | 'con_presupuestos'
const filtro = ref<Filtro>('todos')

onMounted(() => {
  if (auth.user?.id) jobs.fetchClientJobs(auth.user.id)
})

// Presupuestos nuevos o cambios de estado se ven sin recargar
useLiveRefresh(
  () => [
    { table: 'jobs', filter: `client_id=eq.${auth.user?.id}` },
    { table: 'job_quotes' }
  ],
  () => auth.user?.id && jobs.fetchClientJobs(auth.user.id, { silent: true })
)

function pendingCount(job: any): number {
  return (job.quotes ?? []).filter((q: any) => q.status === 'pending').length
}

// Solicitudes activas: todavía sin profesional elegido
const requests = computed(() => jobs.jobs.filter(j => ['open', 'quoted'].includes(j.status)))
// Trabajos que ya pasaron a "En curso" (en proceso, finalizados o cancelados)
const hasJobsInProgressSection = computed(() => jobs.jobs.length > requests.value.length)

function matchesFiltro(job: any): boolean {
  return filtro.value === 'todos' || pendingCount(job) > 0
}

const visibleJobs = computed(() => requests.value.filter(matchesFiltro))

// Etiqueta, avance y próximo paso de cada solicitud ("3 presupuestos, desde $X")
function progressOf(job: Job) {
  const pending = (job.quotes ?? []).filter(q => q.status === 'pending')
  const amounts = pending.map(q => q.amount).filter((a): a is number => a != null)
  return clientJobProgress(job, {
    pendingQuotes: pending.length,
    minQuote: amounts.length ? Math.min(...amounts) : null
  })
}

// Todas / Con presupuestos (las que tienen algo para revisar), con su cantidad
const filtroTabs = computed(() => [
  { value: 'todos', label: 'Todas', count: requests.value.length },
  { value: 'con_presupuestos', label: 'Con presupuestos', count: requests.value.filter(j => pendingCount(j) > 0).length }
])
const filtroTab = computed({
  get: () => filtro.value as string,
  set: (v: string) => { filtro.value = v as Filtro }
})

</script>

<template>
  <div class="relative min-h-full">
    <h1 class="sr-only">Mis solicitudes</h1>
    <!-- Empty state global -->
    <div
      v-if="!jobs.loading && !jobs.jobs.length"
      class="pt-8"
    >
      <AppEmptyState
        icon="clipboard-list"
        title="Todavía no publicaste nada"
        text="Contá tu inconveniente en un solo paso y recibí presupuestos de profesionales de tu zona."
      >
        <button
          class="inline-flex items-center gap-2 bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold px-5 py-3 rounded-button transition-colors active:scale-95"
          @click="router.push('/client/jobs/create')"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
          Publicar un trabajo
        </button>
      </AppEmptyState>
    </div>

    <!-- Lista -->
    <div v-else class="px-4 py-4">
      <!-- Filtro rápido (con una sola solicitud no hace falta) -->
      <AppSegmented v-if="requests.length > 1" v-model="filtroTab" :options="filtroTabs" label="Filtrar solicitudes" class="mb-4" />

      <AppSpinner v-if="jobs.loading" class="py-12" />

      <!-- Sin solicitudes activas (los demás trabajos están en "En curso") -->
      <AppEmptyState v-else-if="!requests.length" icon="clock" title="No tenés solicitudes esperando presupuestos">
        <button
          v-if="hasJobsInProgressSection"
          class="inline-flex items-center gap-1 text-sm font-semibold text-azul-acero hover:underline"
          @click="router.push('/client/in-progress')"
        >
          Ver tus trabajos en curso
          <AppIcon name="arrow-right" :size="14" />
        </button>
      </AppEmptyState>

      <AppEmptyState v-else-if="!visibleJobs.length" icon="sliders" title="No hay solicitudes con este filtro" />

      <!-- Cards -->
      <div v-else class="flex flex-col gap-3">
        <JobCard
          v-for="job in visibleJobs"
          heading-tag="h2"
          :key="job.id"
          :to="`/client/jobs/${job.id}`"
          :title="job.title"
          :category-name="job.category?.name"
          :meta="[job.category?.name, job.city, timeAgoShort(job.created_at)]"
          :urgency="job.urgency"
          :progress="progressOf(job)"
        />
      </div>
    </div>

    <!-- FAB Publicar -->
    <div class="fixed inset-0 mx-auto w-full max-w-md pointer-events-none z-20">
      <button
        class="pointer-events-auto absolute bottom-20 right-4 w-14 h-14 rounded-button bg-amarillo hover:bg-amarillo-dark flex items-center justify-center shadow-lg active:scale-95 transition-all"
        aria-label="Publicar trabajo"
        @click="goToCreate"
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1E2A35" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
        <PremiumBadge v-if="jobLimitReached && !auth.isPremium" label="" inverted class="absolute -top-0.5 -right-0.5 ring-2 ring-crema" />
      </button>
    </div>
  </div>
</template>
