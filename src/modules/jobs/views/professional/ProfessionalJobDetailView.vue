<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { usePlatformFee } from '@/shared/composables/usePlatformFee'
import { supabase } from '@/lib/supabase'
import { urgencyLabel, urgencyColor, jobStatusLabel, jobStatusColor, formatCurrency, timeAgo } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppBadge from '@/shared/components/AppBadge.vue'
import AppInput from '@/shared/components/AppInput.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()
const { feePercent, loadFee, breakdown } = usePlatformFee()

const showQuoteForm = ref(false)
const submitting = ref(false)
const quoteForm = ref({ amount: '', message: '', estimated_start_date: '', estimated_duration: '' })

onMounted(async () => {
  await Promise.all([jobsStore.fetchJob(props.id), loadFee()])
})

const job = computed(() => jobsStore.currentJob)
const myQuote = computed(() =>
  job.value?.quotes?.find(q => q.professional_id === auth.user?.id)
)

const quoteAmount = computed(() => parseFloat(quoteForm.value.amount) || 0)
const feeBreakdown = computed(() => quoteAmount.value > 0 ? breakdown(quoteAmount.value) : null)

async function submitQuote() {
  if (!job.value || !auth.user?.id) return
  submitting.value = true
  try {
    const { error } = await supabase.from('job_quotes').insert({
      job_id: job.value.id,
      professional_id: auth.user.id,
      amount: quoteAmount.value,
      message: quoteForm.value.message || null,
      estimated_start_date: quoteForm.value.estimated_start_date || null,
      estimated_duration: quoteForm.value.estimated_duration || null
    })
    if (error) throw new Error(error.message)
    toast.success('¡Presupuesto enviado!')
    showQuoteForm.value = false
    await jobsStore.fetchJob(props.id)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al enviar presupuesto')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="px-4 py-6">
    <button class="flex items-center gap-1 text-azul-medio text-sm mb-5" @click="router.back()">
      ← Volver
    </button>

    <AppSpinner v-if="jobsStore.loading && !job" class="py-16" />

    <template v-else-if="job">
      <div class="flex items-start justify-between gap-2 mb-4">
        <h1 class="text-xl font-bold text-dark leading-tight flex-1">{{ job.title }}</h1>
        <span :class="['text-xs px-2.5 py-1 rounded-full font-semibold shrink-0', jobStatusColor(job.status)]">
          {{ jobStatusLabel(job.status) }}
        </span>
      </div>

      <AppCard class="mb-4">
        <div class="flex items-center gap-2 mb-3">
          <AppBadge color="azul-gris">{{ job.category?.name }}</AppBadge>
          <span :class="['text-xs px-2 py-0.5 rounded-full', urgencyColor(job.urgency)]">{{ urgencyLabel(job.urgency) }}</span>
        </div>
        <p class="text-sm text-dark leading-relaxed mb-3">{{ job.description }}</p>
        <div class="flex items-center gap-1 text-xs text-azul-medio mb-2">
          <span>📍</span>
          <span>{{ [job.address, job.city, job.province].filter(Boolean).join(', ') }}</span>
        </div>
        <div v-if="job.client" class="flex items-center gap-2 pt-3 border-t border-azul-medio/15">
          <div class="w-7 h-7 rounded-full bg-crema-dark flex items-center justify-center text-xs font-bold text-dark">
            {{ job.client.full_name?.charAt(0) }}
          </div>
          <span class="text-xs text-azul-medio">{{ job.client.full_name }}</span>
          <span class="text-xs text-azul-medio/50">· {{ timeAgo(job.created_at) }}</span>
        </div>
      </AppCard>

      <!-- Presupuesto enviado -->
      <AppCard v-if="myQuote" class="mb-4 border-l-4 border-terracota">
        <p class="text-sm font-semibold text-dark mb-1">Tu presupuesto</p>
        <p class="text-xl font-bold text-azul-acero">{{ formatCurrency(myQuote.amount) }}</p>
        <p v-if="myQuote.message" class="text-sm text-azul-medio mt-2">{{ myQuote.message }}</p>
        <p class="text-xs text-azul-medio mt-2">
          Estado:
          {{ myQuote.status === 'accepted' ? '✅ Aceptado' : myQuote.status === 'rejected' ? '❌ Rechazado' : '⏳ Pendiente' }}
        </p>
        <AppButton v-if="myQuote.status === 'accepted'" variant="secondary" full class="mt-3" @click="router.push('/professional/chat')">
          💬 Ir al chat
        </AppButton>
      </AppCard>

      <!-- Formulario de presupuesto -->
      <template v-else-if="job.status === 'open' || job.status === 'quoted'">
        <template v-if="!showQuoteForm">
          <AppButton full size="lg" @click="showQuoteForm = true">
            Enviar presupuesto
          </AppButton>
        </template>

        <form v-else class="flex flex-col gap-4" @submit.prevent="submitQuote">
          <AppCard>
            <h3 class="font-semibold text-dark mb-4">Tu presupuesto</h3>
            <div class="flex flex-col gap-3">
              <AppInput
                v-model="quoteForm.amount"
                label="Monto ($)"
                type="number"
                placeholder="15000"
                required
                icon="$"
              />

              <!-- Disclaimer de fee -->
              <div v-if="feeBreakdown" class="rounded-xl bg-azul-acero/8 border border-azul-acero/20 px-4 py-3 text-sm">
                <p class="font-semibold text-dark mb-1">Desglose del presupuesto</p>
                <div class="flex justify-between text-azul-medio">
                  <span>Fee de la plataforma ({{ feePercent }}%)</span>
                  <span class="text-terracota font-medium">- {{ formatCurrency(feeBreakdown.fee) }}</span>
                </div>
                <div class="flex justify-between font-bold text-dark border-t border-azul-acero/15 mt-2 pt-2">
                  <span>Vos recibís</span>
                  <span class="text-azul-acero">{{ formatCurrency(feeBreakdown.net) }}</span>
                </div>
              </div>

              <div>
                <label class="text-sm font-medium text-azul-medio block mb-1">Mensaje (opcional)</label>
                <textarea
                  v-model="quoteForm.message"
                  rows="3"
                  placeholder="Describí brevemente cómo encarás el trabajo..."
                  class="w-full rounded-md border border-azul-medio/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
                />
              </div>
              <AppInput v-model="quoteForm.estimated_start_date" label="Fecha estimada de inicio" type="date" />
              <AppInput v-model="quoteForm.estimated_duration" label="Duración estimada" placeholder="Ej: 2 días" />
            </div>
          </AppCard>

          <div class="flex gap-3">
            <AppButton variant="ghost" type="button" @click="showQuoteForm = false">Cancelar</AppButton>
            <AppButton type="submit" :loading="submitting" :disabled="!quoteForm.amount" full>
              Confirmar y enviar
            </AppButton>
          </div>
        </form>
      </template>
    </template>
  </div>
</template>
