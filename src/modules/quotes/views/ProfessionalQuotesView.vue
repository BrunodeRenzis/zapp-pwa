<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { formatCurrency, timeAgo } from '@/shared/utils/formatters'
import type { Job } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import JobStatusStepper from '@/modules/jobs/components/JobStatusStepper.vue'
import CancelJobModal from '@/modules/jobs/components/CancelJobModal.vue'
import ReportJobModal from '@/modules/jobs/components/ReportJobModal.vue'
import JobFilterModal from '@/modules/jobs/components/JobFilterModal.vue'
import type { JobFilters } from '@/modules/jobs/components/JobFilterModal.vue'

const router = useRouter()
const auth = useAuthStore()
const quotes = ref<any[]>([])
const loading = ref(true)

type Filtro = 'todos' | 'pendiente' | 'aceptado' | 'en_proceso' | 'finalizado' | 'cancelado'
const showFilters = ref(false)
const filters = ref<JobFilters>({ estado: 'todos', urgencias: [], rubros: [], maxDistance: null })
const hasActiveFilters = computed(() =>
  filters.value.estado !== 'todos' || filters.value.urgencias.length > 0 ||
  filters.value.rubros.length > 0 || filters.value.maxDistance != null
)
const rubroOptions = computed(() => {
  const map = new Map<string, string>()
  for (const q of quotes.value) {
    const j = (q as any).job
    if (j?.category_id && j?.category?.name) map.set(j.category_id, j.category.name)
  }
  return [...map.entries()].map(([id, name]) => ({ id, name }))
})
function applyFilters(f: JobFilters) {
  filters.value = f
  showFilters.value = false
}

onMounted(async () => {
  if (!auth.user?.id) return
  const me = auth.user.id
  const jobSelect = 'id, client_id, category_id, title, city, province, latitude, longitude, urgency, status, created_at, category:service_categories(name)'

  const [quotesRes, assignedRes] = await Promise.all([
    // Mis cotizaciones (pendientes / aceptadas / rechazadas)
    supabase
      .from('job_quotes')
      .select(`id, job_id, amount, message, status, created_at, job:jobs(${jobSelect})`)
      .eq('professional_id', me),
    // Trabajos donde soy el profesional asignado (aunque no exista fila de cotización)
    supabase
      .from('jobs')
      .select(`${jobSelect}, quotes:job_quotes!job_quotes_job_id_fkey(amount, professional_id)`)
      .eq('selected_professional_id', me)
      .in('status', ['accepted', 'in_progress', 'completed', 'cancelled'])
  ])

  const byJob = new Map<string, any>()

  for (const q of (quotesRes.data ?? []) as any[]) {
    if (!q.job?.id) continue
    byJob.set(q.job.id, {
      id: q.job.id, job_id: q.job.id, job: q.job,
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
  loading.value = false
})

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

const visibleQuotes = computed(() => quotes.value.filter(q => {
  const f = filters.value
  const j = (q as any).job
  if (f.estado !== 'todos' && estadoOf(q).key !== f.estado) return false
  if (f.urgencias.length && !f.urgencias.includes(j?.urgency)) return false
  if (f.rubros.length && !f.rubros.includes(j?.category_id)) return false
  if (f.maxDistance != null) {
    const d = distanceOf(q)
    if (d == null || d > f.maxDistance) return false
  }
  return true
}))

const expandedId = ref<string | null>(null)
function toggle(id: string) {
  expandedId.value = expandedId.value === id ? null : id
}

// ¿El trabajo está activo (aceptado / en proceso) y es de este profesional?
function isActiveWork(q: any): boolean {
  return q.status === 'accepted' && ['accepted', 'in_progress'].includes(q.job?.status)
}

const cancelTarget = ref<Job | null>(null)
function openCancel(q: any) {
  cancelTarget.value = q.job as Job
}
function onCancelled() {
  cancelTarget.value = null
  router.replace('/professional/jobs-cancelled')
}

const reportTarget = ref<Job | null>(null)
function openReport(q: any) {
  reportTarget.value = q.job as Job
}
function onReported() {
  reportTarget.value = null
  router.replace('/professional/report-sent')
}
</script>

<template>
  <div class="px-4 py-4">
    <AppSpinner v-if="loading" class="py-12" />

    <div v-else-if="!quotes.length" class="text-center py-16">
      <span class="text-5xl block mb-4">📋</span>
      <p class="font-semibold text-dark">Todavía no enviaste presupuestos</p>
      <p class="text-sm text-azul-medio mt-1">Encontrá trabajos en Inicio y enviá tu cotización</p>
    </div>

    <template v-else>
      <!-- Filtros -->
      <div class="flex justify-end mb-4">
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

      <div v-if="!visibleQuotes.length" class="text-center py-16 text-azul-medio text-sm">
        No tenés presupuestos en esta categoría.
      </div>

      <!-- Cards -->
      <div v-else class="flex flex-col gap-3">
        <div
          v-for="quote in visibleQuotes"
          :key="quote.id"
          class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)]"
        >
          <div class="flex items-start justify-between gap-2 mb-2.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-azul-medio/15 text-xs font-medium text-dark">
                <span class="w-1.5 h-1.5 rounded-full bg-azul-medio" />
                {{ (quote as any).job?.category?.name }}
              </span>
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold" :class="estadoOf(quote).cls">
                <span class="w-1.5 h-1.5 rounded-full bg-white/70" />
                {{ estadoOf(quote).label }}
              </span>
            </div>
            <div class="text-right shrink-0">
              <p v-if="quote.amount != null" class="text-base font-bold text-azul-acero">{{ formatCurrency(quote.amount) }}</p>
              <span v-if="distanceOf(quote) != null" class="text-xs text-azul-medio">
                a {{ distanceOf(quote)! < 1 ? '<1' : distanceOf(quote)!.toFixed(1) }}km
              </span>
            </div>
          </div>

          <p class="font-bold text-dark text-[15px] leading-snug mb-1">{{ (quote as any).job?.title }}</p>
          <p class="text-xs text-azul-medio mb-3">
            {{ [(quote as any).job?.city, (quote as any).job?.province].filter(Boolean).join(', ') }} · Hace {{ timeAgo(quote.created_at) }}
          </p>

          <div class="flex items-center justify-between">
            <button
              class="px-4 py-2 rounded-xl border border-azul-acero text-azul-acero text-sm font-semibold active:scale-95 transition-transform hover:bg-azul-acero/5"
              @click="router.push(`/professional/jobs/${quote.job_id}`)"
            >
              Ver detalles
            </button>
            <button class="text-azul-medio/50 active:scale-90 transition-transform p-1" @click="toggle(quote.id)">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" :class="expandedId === quote.id ? 'rotate-180' : ''">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </div>

          <!-- Expandido -->
          <div v-if="expandedId === quote.id" class="mt-3 pt-3 border-t border-azul-medio/10">
            <JobStatusStepper :status="(quote as any).job?.status" class="mb-3" />

            <div v-if="isActiveWork(quote)" class="flex flex-wrap gap-2">
              <button
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-dark/40 text-dark text-sm font-semibold active:scale-95 transition-transform"
                @click="router.push('/professional/chat')"
              >
                💬 Ir al chat
              </button>
              <button
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-terracota text-terracota text-sm font-semibold active:scale-95 transition-transform"
                @click="openReport(quote)"
              >
                🚩 Denunciar
              </button>
              <button
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-terracota text-terracota text-sm font-semibold active:scale-95 transition-transform"
                @click="openCancel(quote)"
              >
                ✕ Cancelar trabajo
              </button>
              <button
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amarillo hover:bg-amarillo-dark text-dark text-sm font-semibold active:scale-95 transition-all"
                @click="router.push(`/professional/jobs/${quote.job_id}/finish`)"
              >
                ✓ Finalizar trabajo
              </button>
            </div>

            <div v-else-if="(quote as any).job?.status === 'completed'">
              <button
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-azul-acero hover:bg-azul-acero-dark text-white text-sm font-semibold active:scale-95 transition-all"
                @click="router.push(`/professional/jobs/${quote.job_id}/rate-client`)"
              >
                ⭐ Calificar al cliente
              </button>
            </div>

            <p v-else-if="(quote as any).job?.status === 'cancelled'" class="text-xs text-red-500">Este trabajo fue cancelado.</p>
            <p v-else-if="quote.message" class="text-sm text-azul-medio">{{ quote.message }}</p>
            <p v-else class="text-xs text-azul-medio/60">Presupuesto pendiente de respuesta del cliente.</p>
          </div>
        </div>
      </div>
    </template>

    <!-- Modales -->
    <CancelJobModal
      v-if="cancelTarget"
      :job="cancelTarget"
      @close="cancelTarget = null"
      @cancelled="onCancelled"
    />
    <ReportJobModal
      v-if="reportTarget"
      :job="reportTarget"
      target="client"
      @close="reportTarget = null"
      @sent="onReported"
    />
    <JobFilterModal
      v-if="showFilters"
      :categories="rubroOptions"
      :show-estado="true"
      :initial="filters"
      @close="showFilters = false"
      @apply="applyFilters"
    />
  </div>
</template>
