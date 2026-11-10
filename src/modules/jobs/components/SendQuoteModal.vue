<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted, useId } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { usePlatformFee } from '@/shared/composables/usePlatformFee'
import { formatCurrency } from '@/shared/utils/formatters'
import { getActiveBenefit, commissionWaivedFor } from '@/modules/referrals/services/referrals'
import type { Job, UserBenefit } from '@/types/database'
import AppTextarea from '@/shared/components/AppTextarea.vue'
import { useFormErrors } from '@/shared/composables/useFormErrors'
import { LIMITS, QUOTE_AMOUNT, quoteAmountError, textError, upcomingDateTimeError, nowForDateTimeInput } from '@/shared/utils/validation'

const props = defineProps<{ job: Job }>()
const emit = defineEmits<{ close: []; sent: [] }>()

const auth = useAuthStore()
const toast = useToast()
const { feePercent, loadFee, breakdown } = usePlatformFee()

const amount = ref('')
const message = ref('')
const startDate = ref('')
const submitting = ref(false)
// Título de la ventana, para que se anuncie como diálogo
const titleId = useId()
// Ids para unir cada título con su campo
const fieldIds = { amount: useId(), message: useId(), startDate: useId() }

// Beneficio "trabajo sin comisión" (referidos) disponible para este profesional
const waiver = ref<UserBenefit | null>(null)

onMounted(async () => {
  await loadFee()
  if (auth.user?.id) {
    waiver.value = await getActiveBenefit(auth.user.id, 'commission_waiver').catch(() => null)
  }
})

const amountNum = computed(() => parseFloat(amount.value) || 0)

// Monto entero entre el mínimo y el máximo; la fecha, si la pone, todavía no pasó
const { errors, touch, validate } = useFormErrors({
  amount: () => quoteAmountError(amount.value),
  message: () => textError(message.value, { max: LIMITS.quoteMessage }),
  startDate: () => upcomingDateTimeError(startDate.value)
})
// La comisión se muestra recién con un monto válido
const amountOk = computed(() => !quoteAmountError(amount.value))
const minDateTime = nowForDateTimeInput()
const feeBreakdown = computed(() => amountNum.value > 0 ? breakdown(amountNum.value) : null)

// Comisión que efectivamente se descuenta, con el beneficio aplicado si hay uno
const commission = computed(() => {
  const b = feeBreakdown.value
  if (!b) return null
  const waived = waiver.value ? commissionWaivedFor(b.fee, waiver.value) : 0
  const fee = b.fee - waived
  return { fee, waived, net: amountNum.value - fee }
})

// % efectivo: 0 si se bonifica toda, parcial si la comisión supera el tope del beneficio
const commissionPercentLabel = computed(() => {
  const c = commission.value
  if (!c || !c.waived) return String(feePercent.value)
  const pct = Math.round((c.fee / amountNum.value) * 1000) / 10
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(1).replace('.', ',')
})

async function submit() {
  if (!auth.user?.id) return
  if (!(await validate())) return
  submitting.value = true
  try {
    const { error } = await supabase.from('job_quotes').insert({
      job_id: props.job.id,
      professional_id: auth.user.id,
      amount: Number(amount.value),
      message: message.value.trim() || null,
      estimated_start_date: startDate.value ? new Date(startDate.value).toISOString() : null,
      estimated_duration: null
    })
    if (error) throw new Error(error.message)
    // El paso del trabajo a "quoted" lo hace el trigger trg_mark_job_quoted en la base
    emit('sent')
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al enviar presupuesto')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" @click.self="emit('close')">
      <div role="dialog" aria-modal="true" :aria-labelledby="titleId" class="w-full max-w-md bg-white rounded-t-2xl max-h-[92vh] overflow-y-auto px-5 pt-5 pb-8">
        <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" aria-hidden="true" />
        <div class="flex items-center justify-between mb-4">
          <h2 :id="titleId" class="text-lg font-bold text-dark">Enviar presupuesto</h2>
          <button type="button" class="text-terracota" aria-label="Cerrar" @click="emit('close')">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <!-- Monto -->
        <label :for="fieldIds.amount" class="text-sm font-medium text-azul-gris block mb-1">Monto</label>
        <div class="mb-4">
          <div class="relative">
            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-azul-medio font-semibold">$</span>
            <input
              :id="fieldIds.amount"
              v-model="amount"
              type="number"
              inputmode="numeric"
              placeholder="18000"
              :min="QUOTE_AMOUNT.min"
              :max="QUOTE_AMOUNT.max"
              step="1"
              :aria-invalid="errors.amount ? true : undefined"
              class="w-full rounded-md border bg-white pl-7 pr-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2"
              :class="errors.amount ? 'border-red-400 focus:ring-red-400' : 'border-azul-gris/25 hover:border-azul-gris/40 focus:ring-azul-acero'"
              @blur="touch('amount')"
            />
          </div>
          <p v-if="errors.amount" class="text-xs text-red-500 mt-1" role="alert">{{ errors.amount }}</p>
        </div>

        <!-- Comisión -->
        <div v-if="commission && amountOk" class="rounded-xl bg-azul-acero/8 border border-azul-acero/20 px-3.5 py-2.5 text-sm -mt-3 mb-4">
          <div class="flex justify-between text-azul-medio">
            <span>Comisión de la plataforma ({{ commissionPercentLabel }}%)</span>
            <span class="text-terracota font-medium">- {{ formatCurrency(commission.fee) }}</span>
          </div>
          <p v-if="commission.waived > 0" class="flex gap-1.5 text-xs text-green-700 mt-1">
            <AppIcon name="gift" :size="14" class="mt-px" />
<span>Beneficio por invitación: no pagás {{ formatCurrency(commission.waived) }} de comisión (normalmente {{ feePercent }}%).</span>
          </p>
          <div class="flex justify-between font-bold text-dark border-t border-azul-acero/15 mt-1.5 pt-1.5">
            <span>Vos recibís</span>
            <span class="text-azul-acero">{{ formatCurrency(commission.net) }}</span>
          </div>
          <p v-if="commission.waived > 0" class="text-[11px] text-azul-medio mt-1.5 leading-snug">
            Se usa en el primer trabajo que te paguen. Si ese cliente usa su propio descuento por invitación, tu beneficio queda para el siguiente.
          </p>
        </div>

        <!-- Mensaje -->
        <label :for="fieldIds.message" class="text-sm font-medium text-azul-gris block mb-1">Mensaje</label>
        <AppTextarea
          :id="fieldIds.message"
          v-model="message"
          placeholder="Contale al cliente cómo y cuándo lo resolvés"
          :maxlength="LIMITS.quoteMessage"
          :error="errors.message"
          class="mb-4"
        />

        <!-- Fecha estimada -->
        <label :for="fieldIds.startDate" class="text-sm font-medium text-azul-gris block mb-1">¿Cuándo podés ir?</label>
        <div class="mb-6">
          <input
            :id="fieldIds.startDate"
            v-model="startDate"
            type="datetime-local"
            :min="minDateTime"
            :aria-invalid="errors.startDate ? true : undefined"
            class="w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2"
            :class="errors.startDate ? 'border-red-400 focus:ring-red-400' : 'border-azul-gris/25 hover:border-azul-gris/40 focus:ring-azul-acero'"
            @blur="touch('startDate')"
          />
          <p v-if="errors.startDate" class="text-xs text-red-500 mt-1" role="alert">{{ errors.startDate }}</p>
        </div>

        <button
          class="w-full bg-azul-acero hover:bg-azul-acero-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="submitting"
          @click="submit"
        >
          <svg v-if="submitting" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Enviar presupuesto
        </button>
      </div>
    </div>
  </Teleport>
</template>
