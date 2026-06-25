<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { usePlatformFee } from '@/shared/composables/usePlatformFee'
import { formatCurrency } from '@/shared/utils/formatters'
import type { Job } from '@/types/database'

const props = defineProps<{ job: Job }>()
const emit = defineEmits<{ close: []; sent: [] }>()

const auth = useAuthStore()
const toast = useToast()
const { feePercent, loadFee, breakdown } = usePlatformFee()

const amount = ref('')
const message = ref('')
const startDate = ref('')
const submitting = ref(false)

onMounted(loadFee)

const amountNum = computed(() => parseFloat(amount.value) || 0)
const feeBreakdown = computed(() => amountNum.value > 0 ? breakdown(amountNum.value) : null)

async function submit() {
  if (!auth.user?.id || !amountNum.value) return
  submitting.value = true
  try {
    const { error } = await supabase.from('job_quotes').insert({
      job_id: props.job.id,
      professional_id: auth.user.id,
      amount: amountNum.value,
      message: message.value.trim() || null,
      estimated_start_date: startDate.value || null,
      estimated_duration: null
    })
    if (error) throw new Error(error.message)
    if (props.job.status === 'open') {
      await supabase.from('jobs').update({ status: 'quoted' }).eq('id', props.job.id)
    }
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
      <div class="w-full max-w-md bg-white rounded-t-2xl max-h-[92vh] overflow-y-auto px-5 pt-5 pb-8">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-lg font-bold text-dark">Enviar presupuesto</h2>
          <button class="text-terracota" @click="emit('close')">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <!-- Monto -->
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-1.5">Monto</label>
        <div class="relative mb-1">
          <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-azul-medio font-semibold">$</span>
          <input
            v-model="amount"
            type="number"
            inputmode="numeric"
            placeholder="18000"
            class="w-full rounded-xl border border-azul-medio/25 bg-white pl-7 pr-3.5 py-3 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero"
          />
        </div>

        <!-- Fee -->
        <div v-if="feeBreakdown" class="rounded-xl bg-azul-acero/8 border border-azul-acero/20 px-3.5 py-2.5 text-sm mb-4">
          <div class="flex justify-between text-azul-medio">
            <span>Fee de la plataforma ({{ feePercent }}%)</span>
            <span class="text-terracota font-medium">- {{ formatCurrency(feeBreakdown.fee) }}</span>
          </div>
          <div class="flex justify-between font-bold text-dark border-t border-azul-acero/15 mt-1.5 pt-1.5">
            <span>Vos recibís</span>
            <span class="text-azul-acero">{{ formatCurrency(feeBreakdown.net) }}</span>
          </div>
        </div>

        <!-- Mensaje -->
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-1.5">Mensaje</label>
        <textarea
          v-model="message"
          rows="3"
          placeholder="Contale al cliente cómo y cuándo lo resolvés"
          class="w-full rounded-xl border border-azul-medio/25 bg-white px-3.5 py-3 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none mb-4"
        />

        <!-- Fecha estimada -->
        <label class="text-[11px] font-semibold uppercase tracking-wide text-azul-medio block mb-1.5">¿Cuándo podés ir?</label>
        <input
          v-model="startDate"
          type="datetime-local"
          class="w-full rounded-xl border border-azul-medio/25 bg-white px-3.5 py-3 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-azul-acero mb-6"
        />

        <button
          class="w-full bg-terracota hover:bg-terracota-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="!amountNum || submitting"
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
