<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency, formatDate } from '@/shared/utils/formatters'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { withdrawalDestinationError } from '@/shared/utils/validation'
import {
  fetchEarnings,
  summarizeEarnings,
  requestWithdrawal,
  type EarningsPayment
} from '@/modules/earnings/services/earnings'
import type { WithdrawalRequest } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'

const auth = useAuthStore()
const toast = useToast()

const loading = ref(true)
const payments = ref<EarningsPayment[]>([])
const withdrawals = ref<WithdrawalRequest[]>([])

const totals = computed(() => summarizeEarnings(payments.value, withdrawals.value))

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

useLiveRefresh(
  () => [
    { table: 'job_payments', filter: `professional_id=eq.${auth.user?.id}` },
    { table: 'withdrawal_requests', filter: `professional_id=eq.${auth.user?.id}` }
  ],
  () => load(true)
)

const { errors, touch, validate, reset: resetErrors } = useFormErrors({
  destination: () => withdrawalDestinationError(destination.value)
})

function openForm() {
  destination.value = withdrawals.value[0]?.destination ?? ''
  resetErrors()
  showForm.value = true
}

async function submitWithdrawal() {
  if (submitting.value) return
  if (!(await validate())) return
  const v = destination.value.trim()
  const clean = /^[\d\s-]+$/.test(v) ? v.replace(/\D/g, '') : v
  submitting.value = true
  try {
    await requestWithdrawal(clean)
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
  <div class="h-full flex flex-col">
    <AppSubHeader title="Mis ganancias" fallback="/professional/profile" />

    <AppSpinner v-if="loading" class="py-16" />

    <div v-else class="relative flex-1 min-h-0 overflow-y-auto px-4 py-5 flex flex-col gap-6">
      <p class="text-sm text-azul-medio -mb-2">Lo que cobraste por tus trabajos en Zapp</p>
      <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-5">
        <p class="text-sm text-azul-medio">Disponible para retirar</p>
        <p class="text-3xl font-bold text-azul-acero mt-1">{{ formatCurrency(totals.available) }}</p>

        <div class="grid grid-cols-2 gap-3 mt-4">
          <div class="bg-crema rounded-xl p-3">
            <p class="text-xs text-azul-medio">En garantía</p>
            <p class="font-semibold text-dark">{{ formatCurrency(totals.inEscrow) }}</p>
          </div>
          <div class="bg-crema rounded-xl p-3">
            <p class="text-xs text-azul-medio">Retiros en proceso</p>
            <p class="font-semibold text-dark">{{ formatCurrency(totals.requested) }}</p>
          </div>
        </div>
        <p class="text-xs text-azul-medio mt-3 leading-relaxed">
          El dinero en garantía se libera cuando el cliente confirma que el trabajo está terminado.
        </p>

        <form v-if="showForm" novalidate class="mt-4 flex flex-col gap-2" @submit.prevent="submitWithdrawal">
          <label for="destination" class="text-sm font-medium text-azul-gris">CVU o alias de destino</label>
          <input
            id="destination"
            v-model="destination"
            type="text"
            required
            autocomplete="off"
            placeholder="Ej.: mi.alias.mp"
            maxlength="30"
            :aria-invalid="errors.destination ? true : undefined"
            aria-describedby="destination-help"
            class="w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2"
            :class="errors.destination ? 'border-red-400 focus:ring-red-400' : 'border-azul-gris/25 hover:border-azul-gris/40 focus:ring-azul-acero'"
            @blur="touch('destination')"
          >
          <p v-if="errors.destination" id="destination-help" class="text-xs text-red-500" role="alert">{{ errors.destination }}</p>
          <p v-else id="destination-help" class="text-xs text-azul-gris/60">CVU o CBU de 22 números, o alias de 6 a 20 caracteres</p>
          <div class="flex gap-2 mt-1">
            <button type="button" class="flex-1 bg-white border border-azul-medio/25 text-dark font-semibold py-3 rounded-button" @click="showForm = false">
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

      <section>
        <h2 class="text-base font-bold text-azul-acero px-1 mb-2">Trabajos</h2>
        <AppEmptyState v-if="!payments.length" class="bg-white rounded-xl shadow-sm border border-azul-gris/10" icon="wallet" title="Todavía no tenés trabajos cobrados" compact />
        <ul v-else class="flex flex-col gap-2">
          <li v-for="p in payments" :key="p.id">
            <RouterLink
              :to="`/professional/jobs/${p.job_id}/receipt`"
              class="bg-white rounded-xl shadow-sm border border-azul-gris/10 px-4 py-3 flex items-center justify-between gap-3 hover:bg-azul-acero/5 transition-colors"
            >
              <span class="block min-w-0">
                <span class="block text-sm font-medium text-dark truncate">{{ p.job?.title ?? 'Trabajo' }}</span>
                <span class="block text-xs text-azul-medio">
                  {{ formatDate(p.approved_at ?? p.created_at) }} · {{ PAYMENT_STATUS[p.status] }}
                  <span v-if="p.pro_benefit_id" class="text-green-700"> · <AppIcon name="gift" :size="12" class="inline-block align-[-2px]" /> Sin comisión</span>
                </span>
              </span>
              <span class="flex items-center gap-1.5 shrink-0">
                <span class="text-sm font-semibold" :class="p.status === 'refunded' ? 'text-azul-medio/60 line-through' : 'text-dark'">
                  {{ formatCurrency(p.professional_net) }}
                </span>
                <AppIcon name="chevron-right" :size="16" class="text-azul-medio" />
                <span class="sr-only">Ver comprobante</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section v-if="withdrawals.length">
        <h2 class="text-base font-bold text-azul-acero px-1 mb-2">Retiros</h2>
        <ul class="flex flex-col gap-2">
          <li v-for="w in withdrawals" :key="w.id" class="bg-white rounded-xl shadow-sm border border-azul-gris/10 px-4 py-3 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-medium text-dark truncate">A {{ w.destination }}</p>
              <p class="text-xs text-azul-medio">{{ formatDate(w.created_at) }} · {{ WITHDRAWAL_STATUS[w.status] }}</p>
            </div>
            <span class="text-sm font-semibold text-dark shrink-0">{{ formatCurrency(w.amount) }}</span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
