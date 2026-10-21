<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { supabase } from '@/lib/supabase'
import type { Job } from '@/types/database'
import { urgencyLabel, timeAgo, urgencyDotColor, urgencyTextColor, quotesCountLabel } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobFilterModal from '@/modules/jobs/components/JobFilterModal.vue'
import type { JobFilters } from '@/modules/jobs/components/JobFilterModal.vue'

const router = useRouter()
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
const hasActiveFilters = computed(() =>
  filters.value.urgencias.length > 0 || filters.value.rubros.length > 0 || filters.value.maxDistance != null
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

onMounted(async () => {
  if (!auth.user?.id) return
  const { data } = await supabase
    .from('professional_services')
    .select('category_id')
    .eq('professional_id', auth.user.id)
  categoryIds.value = (data ?? []).map(r => r.category_id)
  const [, direct] = await Promise.all([
    jobsStore.fetchProfessionalFeed(categoryIds.value),
    jobsStore.fetchDirectRequests(auth.user.id)
  ])
  directRequests.value = direct
  quoteCounts.value = await jobsStore.quoteCounts(jobsStore.jobs.map(j => j.id))
})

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

const visibleJobs = computed(() =>
  jobsStore.jobs.filter(j => {
    if ((j.quotes ?? []).some(q => (q as any).professional_id === auth.user?.id)) return false

    if (filters.value.urgencias.length && !filters.value.urgencias.includes(j.urgency)) return false
    if (filters.value.rubros.length && !filters.value.rubros.includes(j.category_id)) return false
    if (filters.value.maxDistance != null) {
      const d = distanceOf(j)
      if (d == null || d > filters.value.maxDistance) return false
    }
    return true
  })
)

// Banner: rubro más pedido
const topCategory = computed(() => {
  const counts: Record<string, number> = {}
  for (const j of jobsStore.jobs) {
    const name = j.category?.name
    if (name) counts[name] = (counts[name] ?? 0) + 1
  }
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
  return entries.length ? entries[0][0] : null
})
</script>

<template>
  <div class="px-4 py-4">
    <!-- Solicitudes directas -->
    <div v-if="pendingDirectRequests.length" class="mb-5">
      <h2 class="text-[11px] font-semibold uppercase tracking-wide text-terracota mb-2">
        📩 Solicitudes directas para vos · {{ pendingDirectRequests.length }}
      </h2>
      <div class="flex flex-col gap-3">
        <button
          v-for="req in pendingDirectRequests"
          :key="req.id"
          type="button"
          class="text-left bg-white rounded-2xl border-2 border-terracota/30 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] active:scale-[0.99] transition-all"
          @click="router.push(`/professional/jobs/${req.id}`)"
        >
          <p class="font-bold text-dark text-sm leading-snug">{{ (req.client as any)?.full_name }} te pidió un presupuesto</p>
          <p class="text-xs text-azul-medio mt-0.5 line-clamp-2">{{ req.description }}</p>
        </button>
      </div>
    </div>

    <!-- Filtros -->
    <div v-if="categoryIds.length && jobsStore.jobs.length" class="flex justify-end mb-4">
      <button
        class="relative inline-flex items-center gap-1.5 bg-azul-acero text-white text-sm font-semibold px-3.5 py-1.5 rounded-full active:scale-95 transition-transform"
        @click="showFilters = true"
      >
        Filtros
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
        </svg>
        <span v-if="hasActiveFilters" class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amarillo ring-2 ring-crema" />
      </button>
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
      <div
        v-for="job in visibleJobs"
        :key="job.id"
        class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)]"
      >
        <div class="flex items-start justify-between gap-2 mb-2.5">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium text-dark">
              <span class="w-1.5 h-1.5 rounded-full bg-azul-medio" />
              {{ job.category?.name }}
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium" :class="urgencyTextColor(job.urgency)">
              <span class="w-1.5 h-1.5 rounded-full" :class="urgencyDotColor(job.urgency)" />
              {{ urgencyLabel(job.urgency) }}
            </span>
          </div>
          <span v-if="distanceOf(job) != null" class="text-xs text-azul-medio shrink-0 mt-1">
            a {{ distanceOf(job)! < 1 ? '<1' : distanceOf(job)!.toFixed(1) }}km
          </span>
        </div>

        <p class="font-bold text-dark text-[15px] leading-snug mb-1">{{ job.title }}</p>
        <p class="text-xs text-azul-medio mb-3">
          {{ [job.city, job.province].filter(Boolean).join(', ') }} · Hace {{ timeAgo(job.created_at) }} · {{ quotesCountLabel(pendingCount(job)) }}
        </p>

        <button
          class="px-4 py-2 rounded-xl border border-azul-acero text-azul-acero text-sm font-semibold active:scale-95 transition-transform hover:bg-azul-acero/5"
          @click="router.push(`/professional/jobs/${job.id}`)"
        >
          Ver detalles
        </button>
      </div>

      <!-- Banner: lo más pedido -->
      <div v-if="topCategory" class="bg-terracota text-white rounded-2xl px-4 py-3 flex items-center gap-2 mt-1">
        <span class="text-lg">⚠️</span>
        <p class="text-sm font-medium">{{ topCategory }} es lo más pedido hoy en tu zona</p>
      </div>
    </div>

    <JobFilterModal
      v-if="showFilters"
      :categories="rubroOptions"
      :initial="filters"
      @close="showFilters = false"
      @apply="applyFilters"
    />
  </div>
</template>
