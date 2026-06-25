<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency, formatDate } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const props = defineProps<{ id: string; quoteId: string }>()
const router = useRouter()
const route = useRoute()
const jobsStore = useJobsStore()
const toast = useToast()

const loading = ref(true)
const opNumber = '#MP-' + Math.floor(10000000 + Math.random() * 89999999)
const paidAt = new Date().toISOString()

onMounted(async () => {
  await jobsStore.fetchJob(props.id)
  loading.value = false
})

const job = computed(() => jobsStore.currentJob)
const quote = computed(() => job.value?.quotes?.find(q => q.id === props.quoteId))
const proName = computed(() => (quote.value as any)?.professional?.full_name ?? 'el profesional')
const methodLabel = computed(() =>
  route.query.m === 'tarjeta' ? 'Tarjeta de crédito/débito' : 'Dinero en cuenta'
)
</script>

<template>
  <div class="min-h-dvh bg-crema flex flex-col w-full max-w-md mx-auto">
    <AppSpinner v-if="loading" class="py-24" />

    <div v-else class="flex-1 flex flex-col items-center justify-center px-6 py-8 text-center">
      <div class="w-24 h-24 rounded-full bg-azul-acero flex items-center justify-center mb-5 shadow-[0_6px_20px_rgba(55,91,139,0.3)]">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
      </div>
      <h1 class="text-2xl font-bold text-dark mb-5">¡Pago aprobado!</h1>

      <!-- Comprobante -->
      <div class="w-full max-w-sm bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] mb-6 text-left">
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">N.º de operación</span>
          <span class="font-medium text-dark">{{ opNumber }}</span>
        </div>
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Método</span>
          <span class="font-medium text-dark">{{ methodLabel }}</span>
        </div>
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Fecha</span>
          <span class="font-medium text-dark">{{ formatDate(paidAt, "d MMM yyyy · HH:mm") }}</span>
        </div>
        <div class="flex justify-between items-center border-t border-azul-medio/10 mt-2 pt-3">
          <span class="font-bold text-dark">Total</span>
          <span class="text-lg font-bold text-azul-acero">{{ formatCurrency(quote?.amount ?? 0) }}</span>
        </div>
      </div>

      <!-- Acciones -->
      <div class="w-full max-w-sm flex flex-col gap-3">
        <button
          class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          @click="router.replace('/client/chat')"
        >
          💬 Ir al chat con {{ proName.split(' ')[0] }}
        </button>
        <button
          class="w-full bg-white border border-azul-medio/25 text-dark font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99]"
          @click="router.replace('/client/jobs')"
        >
          Volver al inicio
        </button>
        <button
          class="w-full border border-terracota text-terracota font-semibold py-3 rounded-xl transition-colors active:scale-[0.99] hover:bg-terracota/5"
          @click="toast.info('El comprobante descargable estará disponible próximamente.')"
        >
          Ver mi comprobante
        </button>
      </div>
    </div>
  </div>
</template>
