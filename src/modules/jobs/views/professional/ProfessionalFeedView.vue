<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { supabase } from '@/lib/supabase'
import type { Job } from '@/types/database'
import { timeAgoShort } from '@/shared/utils/formatters'
import { feedJobProgress, directRequestProgress, type JobPersonInfo } from '@/modules/jobs/utils/jobProgress'
import JobCard from '@/modules/jobs/components/JobCard.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobFilterModal from '@/modules/jobs/components/JobFilterModal.vue'
import type { JobFilters } from '@/modules/jobs/components/JobFilterModal.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import AppFilterButton from '@/shared/components/AppFilterButton.vue'
import AppToggleChip from '@/shared/components/AppToggleChip.vue'
import ProfileCompletionCard from '@/modules/profiles/components/ProfileCompletionCard.vue'
import { usableServices } from '@/modules/profiles/utils/planCategories'

const jobsStore = useJobsStore()
const auth = useAuthStore()
const categoryIds = ref<string[]>([])
const directRequests = ref<Job[]>([])
// Presupuestos pendientes por trabajo, de todos los profesionales (los cuenta el servidor)
const quoteCounts = ref<Record<string, number>>({})

// Solicitudes directas que todavía no respondí: las ya presupuestadas pasan a "Presupuestos"
const pendingDirectRequests = computed(() =>
  directRequests.value.filter(r => !(r.quotes ?? []).some(q => q.professional_id === auth.user?.id))
)

const showFilters = ref(false)
const filters = ref<JobFilters>({ estado: 'todos', urgencias: [], rubros: [], maxDistance: null })
// Cantidad de filtros activos (se muestra en el botón en vez de un puntito)
const activeFilterCount = computed(() =>
  filters.value.urgencias.length + filters.value.rubros.length + (filters.value.maxDistance != null ? 1 : 0)
)

// Rubros disponibles según los trabajos del feed
const rubroOptions = computed(() => {
  const map = new Map<string, string>()
  for (const j of jobsStore.jobs) {
    if (j.category_id && j.category?.name) map.set(j.category_id, j.category.name)
  }
  return [...map.entries()].map(([id, name]) => ({ id, name }))
})

function applyFilters(f: JobFilters) {
  filters.value = f
  showFilters.value = false
}

async function load(silent = false) {
  if (!auth.user?.id) return
  const { data } = await supabase
    .from('professional_services')
    .select('category_id, created_at')
    .eq('professional_id', auth.user.id)
  // Sin Premium, solo los trabajos de su rubro principal
  categoryIds.value = usableServices(data, auth.isPremium).map(r => r.category_id)
  const [, direct] = await Promise.all([
    jobsStore.fetchProfessionalFeed(categoryIds.value, { silent }),
    jobsStore.fetchDirectRequests(auth.user.id)
  ])
  directRequests.value = direct
  quoteCounts.value = await jobsStore.quoteCounts(jobsStore.jobs.map(j => j.id))
}

onMounted(() => load())

// Trabajos nuevos, los que ya tomó otro profesional y las solicitudes directas
// aparecen o desaparecen sin recargar
useLiveRefresh(
  () => [
    { table: 'jobs' },
    { table: 'job_quotes', filter: `professional_id=eq.${auth.user?.id}` }
  ],
  () => load(true)
)

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function distanceOf(job: Job): number | null {
  const cLat = auth.profile?.latitude, cLng = auth.profile?.longitude
  if (cLat == null || cLng == null || job.latitude == null || job.longitude == null) return null
  return haversineKm(cLat, cLng, job.latitude, job.longitude)
}

function pendingCount(job: Job): number {
  return quoteCounts.value[job.id] ?? 0
}

function distanceLabel(job: Job): string | null {
  const d = distanceOf(job)
  return d == null ? null : `a ${d < 1 ? '<1' : d.toFixed(1).replace('.', ',')} km`
}

// El cliente que publicó (para la fila de persona de la tarjeta)
function clientPerson(job: Job): JobPersonInfo | null {
  const c = job.client as any
  if (!c?.full_name) return null
  return { name: c.full_name, avatarUrl: c.avatar_url, rating: c.rating_avg, ratingCount: c.rating_count, role: 'Cliente' }
}

// Trabajos que todavía no presupuesté y que pasan los filtros `f`
function feedMatching(f: JobFilters): Job[] {
  return jobsStore.jobs.filter(j => {
    if ((j.quotes ?? []).some(q => (q as any).professional_id === auth.user?.id)) return false
    if (f.urgencias.length && !f.urgencias.includes(j.urgency)) return false
    if (f.rubros.length && !f.rubros.includes(j.category_id)) return false
    if (f.maxDistance != null) {
      const d = distanceOf(j)
      if (d == null || d > f.maxDistance) return false
    }
    return true
  })
}
const visibleJobs = computed(() => feedMatching(filters.value))
// Para el botón "Ver N trabajos" del panel de filtros
const countFor = (f: JobFilters) => feedMatching(f).length

// Accesos rápidos (los filtros más usados), a un toque
const CERCA_KM = 10
const hasLocation = computed(() => auth.profile?.latitude != null && auth.profile?.longitude != null)
const soloUrgentes = computed({
  get: () => filters.value.urgencias.includes('urgente'),
  set: (on: boolean) => {
    const rest = filters.value.urgencias.filter(u => u !== 'urgente')
    filters.value = { ...filters.value, urgencias: on ? [...rest, 'urgente'] : rest }
  }
})
const cercaDeMi = computed({
  get: () => filters.value.maxDistance === CERCA_KM,
  set: (on: boolean) => { filters.value = { ...filters.value, maxDistance: on ? CERCA_KM : null } }
})

</script>

<template>
  <div class="px-4 py-4">
    <!-- Perfil incompleto: qué falta y acceso a completarlo -->
    <ProfileCompletionCard />

    <!-- Solicitudes directas -->
    <div v-if="pendingDirectRequests.length" class="mb-5">
      <h2 class="text-[11px] font-semibold uppercase tracking-wide text-terracota mb-2 px-1">
        Solicitudes directas para vos · {{ pendingDirectRequests.length }}
      </h2>
      <div class="flex flex-col gap-3">
        <JobCard
          v-for="req in pendingDirectRequests"
          :key="req.id"
          :to="`/professional/jobs/${req.id}`"
          :title="req.title"
          :category-name="req.category?.name"
          :meta="[req.category?.name, timeAgoShort(req.created_at)]"
          :urgency="req.urgency"
          :progress="directRequestProgress(req, (req.client as any)?.full_name)"
          :person="clientPerson(req)"
        />
      </div>
    </div>

    <!-- Filtros: los más usados a un toque y el resto en el panel -->
    <div v-if="categoryIds.length && jobsStore.jobs.length" class="mb-4 flex items-center gap-2">
      <AppToggleChip v-model="soloUrgentes" label="Urgentes" />
      <AppToggleChip v-if="hasLocation" v-model="cercaDeMi" label="Cerca de mí" />
      <AppFilterButton label="Filtros" :active-count="activeFilterCount" class="ml-auto" @click="showFilters = true" />
    </div>

    <AppSpinner v-if="jobsStore.loading" class="py-12" />

    <div v-else-if="!categoryIds.length" class="text-center py-16">
      <span class="text-5xl block mb-4">⚙️</span>
      <p class="font-semibold text-dark">No tenés rubros configurados</p>
      <p class="text-sm text-azul-medio mt-1">Agregá tus rubros desde tu perfil</p>
    </div>

    <div v-else-if="!visibleJobs.length" class="text-center py-16">
      <span class="text-5xl block mb-4">🔍</span>
      <p class="font-semibold text-dark">No hay trabajos disponibles</p>
      <p class="text-sm text-azul-medio mt-1">Cuando los clientes publiquen en tus rubros, aparecerán acá</p>
    </div>

    <!-- Cards -->
    <div v-else class="flex flex-col gap-3">
      <JobCard
        v-for="job in visibleJobs"
        :key="job.id"
        :to="`/professional/jobs/${job.id}`"
        :title="job.title"
        :category-name="job.category?.name"
        :meta="[job.category?.name, job.city, distanceLabel(job), timeAgoShort(job.created_at)]"
        :urgency="job.urgency"
        :progress="feedJobProgress(job, pendingCount(job))"
        :person="clientPerson(job)"
      />

    </div>

    <JobFilterModal
      v-if="showFilters"
      :categories="rubroOptions"
      :initial="filters"
      :count-for="countFor"
      :noun="{ singular: 'trabajo', plural: 'trabajos' }"
      @close="showFilters = false"
      @apply="applyFilters"
    />
  </div>
</template>
