<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, useId } from 'vue'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import type { Job } from '@/types/database'

const props = withDefaults(defineProps<{
  job: Job
  reasons?: string[]
}>(), {
  reasons: () => ['Surgió un imprevisto', 'El cliente no responde', 'El trabajo excede mi disponibilidad', 'Otro']
})

const emit = defineEmits<{ close: []; cancelled: [] }>()

const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()

const reason = ref(props.reasons[0])
const cancelling = ref(false)
// Título de la ventana, para que se anuncie como diálogo
const titleId = useId()

async function confirm() {
  if (!auth.user?.id) return
  cancelling.value = true
  try {
    await jobsStore.cancelJob(props.job.id, reason.value, auth.user.id)
    emit('cancelled')
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al cancelar el trabajo')
  } finally {
    cancelling.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" @click.self="emit('close')">
      <div role="dialog" aria-modal="true" :aria-labelledby="titleId" class="w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-8">
        <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" aria-hidden="true" />
        <div class="flex items-center justify-between mb-3">
          <h2 :id="titleId" class="text-lg font-bold text-dark">Cancelar trabajo</h2>
          <button type="button" class="text-terracota" aria-label="Cerrar" @click="emit('close')">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <div class="bg-terracota/10 border border-terracota/30 rounded-xl px-3.5 py-2.5 mb-5">
          <p class="flex gap-2 text-xs text-terracota leading-relaxed">
            <AppIcon name="alert-triangle" :size="16" class="mt-px" />
<span>Cancelar podría afectar tu reputación. Si ya pagaste, el reembolso se procesa por MercadoPago.</span>
          </p>
        </div>

        <p :id="`${titleId}-motivo`" class="text-sm font-medium text-azul-gris mb-2">Motivo de la cancelación</p>
        <div class="flex flex-col gap-2 mb-5" role="radiogroup" :aria-labelledby="`${titleId}-motivo`">
          <button
            v-for="r in reasons"
            :key="r"
            type="button"
            role="radio"
            :aria-checked="reason === r"
            class="flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm text-left transition-colors"
            :class="reason === r ? 'border-terracota bg-terracota/5 text-dark font-medium' : 'border-azul-medio/20 text-azul-medio'"
            @click="reason = r"
          >
            {{ r }}
            <span class="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center" :class="reason === r ? 'border-terracota' : 'border-azul-medio/30'">
              <span v-if="reason === r" class="w-2 h-2 rounded-full bg-terracota" />
            </span>
          </button>
        </div>

        <button
          class="w-full bg-terracota hover:bg-terracota-dark disabled:opacity-50 text-white font-semibold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
          :disabled="cancelling"
          @click="confirm"
        >
          <svg v-if="cancelling" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Cancelar trabajo
        </button>
      </div>
    </div>
  </Teleport>
</template>
