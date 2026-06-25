<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const props = defineProps<{ id: string; quoteId: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const loading = ref(true)
const paying = ref(false)
const method = ref<'saldo' | 'tarjeta'>('saldo')

const methods = [
  { value: 'saldo' as const, label: 'Dinero en MercadoPago', hint: 'Saldo disponible', icon: 'M2 7h20v10H2z M2 11h20' },
  { value: 'tarjeta' as const, label: 'Tarjeta de Crédito/Débito', hint: 'Visa · Master · Amex', icon: 'M2 5h20v14H2z M2 10h20' }
]

onMounted(async () => {
  await jobsStore.fetchJob(props.id)
  loading.value = false
})

const job = computed(() => jobsStore.currentJob)
const quote = computed(() => job.value?.quotes?.find(q => q.id === props.quoteId))
const pro = computed(() => (quote.value as any)?.professional)

// Pago SIMULADO: acepta el presupuesto, arranca el trabajo y abre el chat
async function pay() {
  if (!job.value || !quote.value || !auth.user?.id) return
  paying.value = true
  try {
    const proId = quote.value.professional_id
    const { error } = await supabase
      .from('jobs')
      .update({ status: 'in_progress', selected_professional_id: proId, accepted_quote_id: quote.value.id })
      .eq('id', job.value.id)
    if (error) throw new Error(error.message)

    await supabase.from('job_quotes').update({ status: 'rejected' }).eq('job_id', job.value.id).neq('id', quote.value.id)
    await supabase.from('job_quotes').update({ status: 'accepted' }).eq('id', quote.value.id)

    const { error: convError } = await supabase.from('conversations').insert({
      job_id: job.value.id,
      client_id: auth.user.id,
      professional_id: proId
    })
    if (convError) console.error('Conv error:', convError)

    router.replace(`/client/jobs/${props.id}/paid/${props.quoteId}?m=${method.value}`)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al procesar el pago')
  } finally {
    paying.value = false
  }
}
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
      <!-- Resumen -->
      <div class="bg-white rounded-2xl border border-azul-medio/10 p-4 shadow-[0_1px_3px_rgba(30,42,53,0.06)] mb-5">
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Trabajo</span>
          <span class="font-medium text-dark text-right">{{ job.title }}</span>
        </div>
        <div class="flex justify-between text-sm py-1">
          <span class="text-azul-medio">Profesional</span>
          <span class="font-medium text-dark text-right">{{ pro?.full_name }}</span>
        </div>
        <div class="flex justify-between items-center border-t border-azul-medio/10 mt-2 pt-3">
          <span class="font-bold text-dark">Total</span>
          <span class="text-xl font-bold text-azul-acero">{{ formatCurrency(quote.amount) }}</span>
        </div>
      </div>

      <!-- Método de pago -->
      <h2 class="text-base font-bold text-dark mb-3">Método de pago</h2>
      <div class="flex flex-col gap-2.5">
        <button
          v-for="m in methods"
          :key="m.value"
          type="button"
          class="flex items-center gap-3 px-4 py-3 rounded-2xl border bg-white text-left transition-colors"
          :class="method === m.value ? 'border-azul-acero' : 'border-azul-medio/20'"
          @click="method = m.value"
        >
          <span class="w-10 h-10 rounded-lg bg-azul-acero/10 flex items-center justify-center text-azul-acero shrink-0">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="m.icon" /></svg>
          </span>
          <div class="flex-1 min-w-0">
            <p class="font-semibold text-dark text-sm">{{ m.label }}</p>
            <p class="text-xs text-azul-medio">{{ m.hint }}</p>
          </div>
          <span class="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center" :class="method === m.value ? 'border-azul-acero' : 'border-azul-medio/30'">
            <span v-if="method === m.value" class="w-2 h-2 rounded-full bg-azul-acero" />
          </span>
        </button>
      </div>
    </div>

    <!-- CTA -->
    <div v-if="!loading" class="shrink-0 px-4 py-4 bg-crema border-t border-azul-medio/10 pb-safe">
      <button
        class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        :disabled="paying"
        @click="pay"
      >
        <svg v-if="paying" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        Continuar con MercadoPago
      </button>
    </div>
  </div>
</template>
