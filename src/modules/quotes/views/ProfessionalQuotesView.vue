<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { timeAgoShort } from '@/shared/utils/formatters'
import { proJobProgress, type JobPersonInfo } from '@/modules/jobs/utils/jobProgress'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobCard from '@/modules/jobs/components/JobCard.vue'
import JobFilterModal from '@/modules/jobs/components/JobFilterModal.vue'
import type { JobFilters } from '@/modules/jobs/components/JobFilterModal.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import AppSegmented from '@/shared/components/AppSegmented.vue'
import AppFilterButton from '@/shared/components/AppFilterButton.vue'
import { fetchMyRubros, rubroFilterOptions, type Rubro } from '@/modules/profiles/services/myRubros'

const auth = useAuthStore()
const quotes = ref<any[]>([])
const ratedJobs = ref<Set<string>>(new Set())
const loading = ref(true)

type Filtro = 'todos' | 'pendiente' | 'aceptado' | 'en_proceso' | 'finalizado' | 'cancelado'
const showFilters = ref(false)
const filters = ref<JobFilters>({ estado: 'todos', urgencias: [], rubros: [], maxDistance: null })
// Filtros del panel (sin el estado, que se elige con las pestañas)
const activeFilterCount = computed(() =>
  filters.value.urgencias.length + filters.value.rubros.length + (filters.value.maxDistance != null ? 1 : 0)
)
// Filtro por rubro: mis rubros (los que permite mi plan) y además los de
// presupuestos de otros rubros (por ejemplo, de cuando era Premium)
const myRubros = ref<Rubro[]>([])
const rubroOptions = computed(() =>
  rubroFilterOptions(
    myRubros.value,
    quotes.value
      .map(q => (q as any).job)
      .filter(j => j?.category_id && j?.category?.name)
      .map(j => ({ id: j.category_id, name: j.category.name }))
  )
)
function applyFilters(f: JobFilters) {
  filters.value = f
  showFilters.value = false
}

async function load() {
  if (!auth.user?.id) return
  const me = auth.user.id
  const jobSelect = 'id, client_id, category_id, title, city, province, latitude, longitude, urgency, status, created_at, selected_professional_id, accepted_quote_id, completion_photos, category:service_categories(name), client:profiles!jobs_client_id_fkey(full_name, avatar_url, rating_avg, rating_count)'

  const [quotesRes, assignedRes, rubros] = await Promise.all([
    // Mis cotizaciones (pendientes / aceptadas / rechazadas)
    supabase
      .from('job_quotes')
      .select(`id, job_id, amount, message, status, created_at, job:jobs!job_quotes_job_id_fkey(${jobSelect})`)
      .eq('professional_id', me),
    // Trabajos donde soy el profesional asignado (aunque no exista fila de cotización)
    supabase
      .from('jobs')
      .select(`${jobSelect}, quotes:job_quotes!job_quotes_job_id_fkey(amount, professional_id)`)
      .eq('selected_professional_id', me)
      .in('status', ['accepted', 'in_progress', 'completed', 'cancelled']),
    fetchMyRubros(me, auth.isPremium)
  ])
  myRubros.value = rubros

  const byJob = new Map<string, any>()

  for (const q of (quotesRes.data ?? []) as any[]) {
    const job = Array.isArray(q.job) ? q.job[0] : q.job
    if (!job?.id) continue
    byJob.set(job.id, {
      id: job.id, job_id: job.id, job,
      amount: q.amount, status: q.status, message: q.message, created_at: q.created_at
    })
  }
  for (const j of (assignedRes.data ?? []) as any[]) {
    if (byJob.has(j.id)) continue
    const myQ = (j.quotes ?? []).find((x: any) => x.professional_id === me)
    byJob.set(j.id, {
      id: j.id, job_id: j.id, job: j,
      amount: myQ?.amount ?? null, status: 'accepted', message: null, created_at: j.created_at
    })
  }

  quotes.value = [...byJob.values()].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  // Trabajos donde ya califiqué al cliente
  const { data: myReviews } = await supabase
    .from('reviews')
    .select('job_id')
    .eq('reviewer_id', me)
  ratedJobs.value = new Set((myReviews ?? []).map((r: any) => r.job_id))

  // Primera carga con presupuestos pero ninguno activo: se abre el historial
  if (loading.value && quotes.value.length && !quotes.value.some(q => inBucket(q, 'activos'))) bucket.value = 'historial'
  loading.value = false
}

onMounted(load)

// Presupuestos aceptados o rechazados y cambios de estado de mis trabajos
useLiveRefresh(
  () => [
    { table: 'job_quotes', filter: `professional_id=eq.${auth.user?.id}` },
    { table: 'jobs', filter: `selected_professional_id=eq.${auth.user?.id}` }
  ],
  load
)

interface Estado { key: Filtro; label: string; cls: string }
function estadoOf(q: any): Estado {
  const js = q.job?.status
  if (js === 'cancelled') return { key: 'cancelado', label: 'Cancelado', cls: 'bg-red-500 text-white' }
  if (q.status === 'rejected') return { key: 'cancelado', label: 'Rechazado', cls: 'bg-red-500 text-white' }
  if (js === 'completed') return { key: 'finalizado', label: 'Finalizado', cls: 'bg-green-600 text-white' }
  if (js === 'in_progress') return { key: 'en_proceso', label: 'En proceso', cls: 'bg-azul-acero text-white' }
  if (js === 'accepted' || q.status === 'accepted') return { key: 'aceptado', label: 'Aceptado', cls: 'bg-azul-acero text-white' }
  return { key: 'pendiente', label: 'Pendiente', cls: 'bg-dark text-white' }
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
function distanceOf(q: any): number | null {
  const cLat = auth.profile?.latitude, cLng = auth.profile?.longitude
  const jLat = q.job?.latitude, jLng = q.job?.longitude
  if (cLat == null || cLng == null || jLat == null || jLng == null) return null
  return haversineKm(cLat, cLng, jLat, jLng)
}

// Presupuestos que pasan los filtros `f` del panel (urgencia, rubro, distancia)
function panelMatching(f: JobFilters) {
  return quotes.value.filter(q => {
  const j = (q as any).job
  if (f.urgencias.length && !f.urgencias.includes(j?.urgency)) return false
  if (f.rubros.length && !f.rubros.includes(j?.category_id)) return false
  if (f.maxDistance != null) {
    const d = distanceOf(q)
    if (d == null || d > f.maxDistance) return false
  }
  return true
  })
}
const panelFiltered = computed(() => panelMatching(filters.value))


// Activos (pendientes, aceptados, en proceso) o Historial (finalizados,
// cancelados, rechazados): así se separan los pedidos en curso de los terminados
type Bucket = 'activos' | 'historial'
const bucket = ref<Bucket>('activos')
const ACTIVE_KEYS = ['pendiente', 'aceptado', 'en_proceso']
const inBucket = (q: any, b: Bucket) => ACTIVE_KEYS.includes(estadoOf(q).key) === (b === 'activos')

const visibleQuotes = computed(() => panelFiltered.value.filter(q => inBucket(q, bucket.value)))
const bucketOptions = computed(() => [
  { value: 'activos', label: 'Activos', count: panelFiltered.value.filter(q => inBucket(q, 'activos')).length },
  { value: 'historial', label: 'Historial', count: panelFiltered.value.filter(q => inBucket(q, 'historial')).length }
])
const bucketModel = computed({
  get: () => bucket.value as string,
  set: (v: string) => { bucket.value = v as Bucket }
})
// Para el botón "Ver N presupuestos" del panel (dentro del grupo elegido)
const countFor = (f: JobFilters) => panelMatching(f).filter(q => inBucket(q, bucket.value)).length


// ¿El trabajo está activo (aceptado / en proceso) y es de este profesional?
function distanceLabel(q: any): string | null {
  const d = distanceOf(q)
  return d == null ? null : `a ${d < 1 ? '<1' : d.toFixed(1).replace('.', ',')} km`
}

// El cliente del trabajo (para la fila de persona de la tarjeta)
function clientPerson(q: any): JobPersonInfo | null {
  const c = Array.isArray(q.job?.client) ? q.job.client[0] : q.job?.client
  if (!c?.full_name) return null
  return { name: c.full_name, avatarUrl: c.avatar_url, rating: c.rating_avg, ratingCount: c.rating_count, role: 'Cliente' }
}

function progressOf(q: any) {
  return proJobProgress(q.job, {
    meId: auth.user?.id,
    myQuoteStatus: q.status,
    clientName: clientPerson(q)?.name,
    rated: ratedJobs.value.has(q.job_id)
  })
}

// El chat se habilita recién cuando el cliente pagó (trabajo en proceso)
function chatOf(q: any) {
  if (q.status !== 'accepted' || q.job?.status !== 'in_progress') return null
  return { to: `/professional/chat?job=${q.job_id}`, label: `Chat con ${clientPerson(q)?.name.split(' ')[0] ?? 'el cliente'}` }
}
</script>

<template>
  <div class="px-4 py-4">
    <h1 class="sr-only">Mis presupuestos</h1>
    <AppSpinner v-if="loading" class="py-12" />

    <AppEmptyState
      v-else-if="!quotes.length"
      icon="clipboard-list"
      title="Todavía no enviaste presupuestos"
      text="Encontrá trabajos en Inicio y enviá tu cotización."
    />

    <template v-else>
      <!-- Activos / Historial + resto de los filtros en el panel -->
      <div class="mb-4 flex items-center gap-2">
        <AppSegmented v-model="bucketModel" :options="bucketOptions" label="Presupuestos" class="flex-1" />
        <AppFilterButton :active-count="activeFilterCount" @click="showFilters = true" />
      </div>

      <AppEmptyState v-if="!visibleQuotes.length && activeFilterCount" icon="sliders" title="No hay presupuestos con estos filtros" />
      <AppEmptyState v-else-if="!visibleQuotes.length && bucket === 'activos'" icon="clipboard-list" title="No tenés presupuestos activos" />
      <AppEmptyState v-else-if="!visibleQuotes.length" icon="clock" title="Todavía no hay trabajos en tu historial" />

      <!-- Cards -->
      <div v-else class="flex flex-col gap-3">
        <JobCard
          v-for="quote in visibleQuotes"
          heading-tag="h2"
          :key="quote.id"
          :to="`/professional/jobs/${quote.job_id}`"
          :title="quote.job?.title"
          :category-name="quote.job?.category?.name"
          :meta="[quote.job?.category?.name, quote.job?.city, distanceLabel(quote), timeAgoShort(quote.created_at)]"
          :progress="progressOf(quote)"
          :person="clientPerson(quote)"
          :amount="quote.amount"
          amount-note="Tu presupuesto"
          :chat="chatOf(quote)"
        />
      </div>
    </template>

    <!-- Modales -->
    <JobFilterModal
      v-if="showFilters"
      :categories="rubroOptions"
      :initial="filters"
      :count-for="countFor"
      :noun="{ singular: 'presupuesto', plural: 'presupuestos' }"
      @close="showFilters = false"
      @apply="applyFilters"
    />
  </div>
</template>
