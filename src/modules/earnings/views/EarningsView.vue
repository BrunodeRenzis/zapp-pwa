<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency, formatDate } from '@/shared/utils/formatters'
import {
  fetchEarnings,
  summarizeEarnings,
  requestWithdrawal,
  type EarningsPayment
} from '@/modules/earnings/services/earnings'
import type { WithdrawalRequest } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const loading = ref(true)
const payments = ref<EarningsPayment[]>([])
const withdrawals = ref<WithdrawalRequest[]>([])

const totals = computed(() => summarizeEarnings(payments.value, withdrawals.value))

// Formulario de retiro
const showForm = ref(false)
const destination = ref('')
const submitting = ref(false)

const PAYMENT_STATUS: Record<string, string> = {
  approved: 'En garantía',
  released: 'Disponible',
  refunded: 'Reembolsado al cliente'
}
const WITHDRAWAL_STATUS: Record<string, string> = {
  requested: 'Solicitado',
  paid: 'Transferido',
  rejected: 'Rechazado'
}

async function load(silent = false) {
  if (!auth.user?.id) return
  if (!silent) loading.value = true
  try {
    const data = await fetchEarnings(auth.user.id)
    payments.value = data.payments
    withdrawals.value = data.withdrawals
  } catch {
    if (!silent) toast.error('No pudimos cargar tus ganancias.')
  } finally {
    if (!silent) loading.value = false
  }
}

onMounted(() => load())

// Pagos que entran en garantía o se liberan, y retiros que se procesan
useLiveRefresh(
  () => [
    { table: 'job_payments', filter: `professional_id=eq.${auth.user?.id}` },
    { table: 'withdrawal_requests', filter: `professional_id=eq.${auth.user?.id}` }
  ],
  () => load(true)
)

function openForm() {
  // Precargamos el último CVU/alias usado
  destination.value = withdrawals.value[0]?.destination ?? ''
  showForm.value = true
}

async function submitWithdrawal() {
  if (submitting.value) return
  submitting.value = true
  try {
    await requestWithdrawal(destination.value)
    toast.success('Pedido de retiro enviado. Te avisamos cuando se transfiera.')
    showForm.value = false
    await load()
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'No pudimos procesar el retiro.')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div>
    <!-- Header -->
    <div class="bg-azul-acero px-4 pt-6 pb-8 text-white">
      <button class="inline-flex items-center gap-1 bg-terracota hover:bg-terracota-dark text-white text-sm font-semibold px-3.5 py-1.5 rounded-button active:scale-95 transition-all mb-5" @click="router.back()">
        ← Volver
      </button>
      <h1 class="text-2xl font-bold leading-tight">Mis ganancias</h1>
      <p class="text-white/70 text-sm mt-1">Lo que cobraste por tus trabajos en Zapp</p>
    </div>

    <AppSpinner v-if="loading" class="py-16" />

    <div v-else class="px-4 py-6 flex flex-col gap-6">
      <!-- Saldo -->
      <div class="bg-white rounded-2xl border border-dark/10 p-5 shadow-sm">
        <p class="text-sm text-dark/60">Disponible para retirar</p>
        <p class="text-3xl font-bold text-azul-acero mt-1">{{ formatCurrency(totals.available) }}</p>

        <div class="grid grid-cols-2 gap-3 mt-4">
          <div class="bg-crema rounded-xl p-3">
            <p class="text-xs text-dark/60">En garantía</p>
            <p class="font-semibold text-dark">{{ formatCurrency(totals.inEscrow) }}</p>
          </div>
          <div class="bg-crema rounded-xl p-3">
            <p class="text-xs text-dark/60">Retiros en proceso</p>
            <p class="font-semibold text-dark">{{ formatCurrency(totals.requested) }}</p>
          </div>
        </div>
        <p class="text-xs text-dark/50 mt-3 leading-relaxed">
          El dinero en garantía se libera cuando el cliente confirma que el trabajo está terminado.
        </p>

        <!-- Solicitar retiro -->
        <form v-if="showForm" class="mt-4 flex flex-col gap-2" @submit.prevent="submitWithdrawal">
          <label for="destination" class="text-sm font-medium text-dark">CVU o alias de destino</label>
          <input
            id="destination"
            v-model="destination"
            type="text"
            required
            autocomplete="off"
            placeholder="Ej.: mi.alias.mp"
            class="w-full rounded-xl border border-dark/15 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-azul-acero"
          >
          <div class="flex gap-2 mt-1">
            <button type="button" class="flex-1 bg-white border border-dark/15 text-dark font-semibold py-3 rounded-button" @click="showForm = false">
              Cancelar
            </button>
            <button type="submit" :disabled="submitting" class="flex-1 bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3 rounded-button disabled:opacity-60">
              {{ submitting ? 'Enviando…' : `Retirar ${formatCurrency(totals.available)}` }}
            </button>
          </div>
        </form>
        <button
          v-else
          :disabled="totals.available <= 0"
          class="mt-4 w-full bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3.5 rounded-button transition-colors active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
          @click="openForm"
        >
          Solicitar retiro
        </button>
      </div>

      <!-- Trabajos cobrados -->
      <section>
        <h2 class="text-base font-bold text-dark mb-3">Trabajos</h2>
        <p v-if="!payments.length" class="text-sm text-dark/50">Todavía no tenés trabajos cobrados.</p>
        <ul v-else class="flex flex-col gap-2">
          <li v-for="p in payments" :key="p.id" class="bg-white rounded-xl border border-dark/10 px-4 py-3 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-medium text-dark truncate">{{ p.job?.title ?? 'Trabajo' }}</p>
              <p class="text-xs text-dark/50">
                {{ formatDate(p.approved_at ?? p.created_at) }} · {{ PAYMENT_STATUS[p.status] }}
                <span v-if="p.pro_benefit_id" class="text-green-700"> · 🎁 Sin comisión</span>
              </p>
            </div>
            <span class="text-sm font-semibold shrink-0" :class="p.status === 'refunded' ? 'text-dark/40 line-through' : 'text-dark'">
              {{ formatCurrency(p.professional_net) }}
            </span>
          </li>
        </ul>
      </section>

      <!-- Retiros -->
      <section v-if="withdrawals.length">
        <h2 class="text-base font-bold text-dark mb-3">Retiros</h2>
        <ul class="flex flex-col gap-2">
          <li v-for="w in withdrawals" :key="w.id" class="bg-white rounded-xl border border-dark/10 px-4 py-3 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-medium text-dark truncate">A {{ w.destination }}</p>
              <p class="text-xs text-dark/50">{{ formatDate(w.created_at) }} · {{ WITHDRAWAL_STATUS[w.status] }}</p>
            </div>
            <span class="text-sm font-semibold text-dark shrink-0">{{ formatCurrency(w.amount) }}</span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
