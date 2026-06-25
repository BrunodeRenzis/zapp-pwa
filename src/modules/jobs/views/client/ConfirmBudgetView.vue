<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { formatCurrency } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const props = defineProps<{ id: string; quoteId: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()

const loading = ref(true)

onMounted(async () => {
  await jobsStore.fetchJob(props.id)
  loading.value = false
})

const job = computed(() => jobsStore.currentJob)
const quote = computed(() => job.value?.quotes?.find(q => q.id === props.quoteId))
const pro = computed(() => (quote.value as any)?.professional)

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
const distance = computed(() => {
  const cLat = auth.profile?.latitude, cLng = auth.profile?.longitude
  const pLat = pro.value?.latitude, pLng = pro.value?.longitude
  if (cLat == null || cLng == null || pLat == null || pLng == null) return null
  return haversineKm(cLat, cLng, pLat, pLng)
})
</script>

<template>
  <div class="h-dvh flex flex-col bg-crema w-full max-w-md mx-auto overflow-hidden">
    <header class="sticky top-0 z-20 bg-azul-acero text-white px-4 py-3.5 flex items-center gap-3 shrink-0">
      <button class="text-amarillo active:scale-90 transition-transform" @click="router.back()">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <h1 class="text-lg font-bold">Confirmar presupuesto</h1>
    </header>

    <AppSpinner v-if="loading" class="py-16" />

    <div v-else-if="job && quote" class="flex-1 min-h-0 overflow-y-auto px-4 py-5">
      <!-- Profesional -->
      <div class="flex items-center gap-3 mb-4">
        <div class="w-12 h-12 rounded-full bg-terracota/15 flex items-center justify-center font-bold text-terracota shrink-0">
          {{ pro?.full_name?.charAt(0) }}
        </div>
        <div>
          <p class="font-bold text-dark">{{ pro?.full_name }}</p>
          <div class="flex items-center gap-1.5 text-xs text-azul-medio">
            <span class="text-amarillo">★</span>
            <span class="font-medium text-dark">{{ Number(pro?.rating_avg ?? 0).toFixed(1) }}</span>
            <span class="text-azul-medio/60">({{ pro?.rating_count ?? 0 }})</span>
            <template v-if="distance != null">
              <span class="text-azul-medio/40">·</span>
              <span>a {{ distance < 1 ? '<1' : distance.toFixed(1) }} km</span>
            </template>
          </div>
        </div>
      </div>

      <!-- Detalles -->
      <div class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] mb-4">
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Trabajo</span>
          <span class="font-medium text-dark text-right">{{ job.title }}</span>
        </div>
        <div v-if="quote.estimated_start_date" class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Fecha estimada</span>
          <span class="font-medium text-dark text-right">{{ quote.estimated_start_date }}</span>
        </div>
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Ubicación</span>
          <span class="font-medium text-dark text-right">{{ [job.city, job.province].filter(Boolean).join(', ') }}</span>
        </div>
        <div class="flex justify-between items-center border-t border-azul-medio/10 mt-2 pt-3">
          <span class="font-bold text-dark">Presupuesto acordado</span>
          <span class="text-xl font-bold text-azul-acero">{{ formatCurrency(quote.amount) }}</span>
        </div>
      </div>

      <!-- Aviso garantía -->
      <div class="bg-terracota/90 text-white rounded-2xl px-4 py-3 flex gap-2.5">
        <span class="text-lg shrink-0">ⓘ</span>
        <p class="text-sm leading-relaxed">
          Al confirmar, el monto se paga a MercadoPago y se queda <strong>retenido en garantía</strong>.
          Se libera al profesional en cuanto confirmás que el trabajo está terminado.
        </p>
      </div>
    </div>

    <!-- CTAs -->
    <div v-if="!loading" class="shrink-0 px-4 py-4 bg-crema border-t border-azul-medio/10 pb-safe flex flex-col gap-3">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99]"
        @click="router.push(`/client/jobs/${id}/pay/${quoteId}`)"
      >
        Confirmar y continuar el pago
      </button>
      <button
        class="w-full border border-terracota text-terracota font-semibold py-3 rounded-xl transition-colors active:scale-[0.99] hover:bg-terracota/5"
        @click="router.back()"
      >
        Cancelar presupuesto
      </button>
    </div>
  </div>
</template>
