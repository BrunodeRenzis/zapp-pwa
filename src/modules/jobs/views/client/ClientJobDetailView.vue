<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useJobsStore } from '@/modules/jobs/store/jobs.store'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { supabase } from '@/lib/supabase'
import { urgencyLabel, urgencyColor, jobStatusLabel, jobStatusColor, formatCurrency, timeAgo } from '@/shared/utils/formatters'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppBadge from '@/shared/components/AppBadge.vue'

const props = defineProps<{ id: string }>()
const router = useRouter()
const jobsStore = useJobsStore()
const auth = useAuthStore()
const toast = useToast()
const accepting = ref<string | null>(null)

onMounted(() => jobsStore.fetchJob(props.id))

const job = computed(() => jobsStore.currentJob)
const pendingQuotes = computed(() => job.value?.quotes?.filter(q => q.status === 'pending') ?? [])

async function acceptQuote(quoteId: string, professionalId: string) {
  if (!job.value) return
  accepting.value = quoteId
  try {
    const { error } = await supabase
      .from('jobs')
      .update({
        status: 'in_progress',
        selected_professional_id: professionalId,
        accepted_quote_id: quoteId
      })
      .eq('id', job.value.id)
    if (error) throw new Error(error.message)

    // Mark other quotes as rejected
    await supabase
      .from('job_quotes')
      .update({ status: 'rejected' })
      .eq('job_id', job.value.id)
      .neq('id', quoteId)

    await supabase.from('job_quotes').update({ status: 'accepted' }).eq('id', quoteId)

    // Create conversation
    const { error: convError } = await supabase.from('conversations').insert({
      job_id: job.value.id,
      client_id: auth.user!.id,
      professional_id: professionalId
    })
    if (convError) console.error('Conv error:', convError)

    toast.success('¡Presupuesto aceptado! Ya podés chatear con el profesional.')
    await jobsStore.fetchJob(props.id)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al aceptar')
  } finally {
    accepting.value = null
  }
}
</script>

<template>
  <div class="px-4 py-6">
    <button class="flex items-center gap-1 text-azul-gris text-sm mb-5" @click="router.back()">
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
        <div class="flex items-center gap-1 text-xs text-azul-gris">
          <span>📍</span>
          <span>{{ [job.address, job.city, job.province].filter(Boolean).join(', ') }}</span>
        </div>
        <p class="text-xs text-azul-gris/50 mt-2">{{ timeAgo(job.created_at) }}</p>
      </AppCard>

      <!-- Accepted quote / in progress -->
      <div v-if="job.status === 'in_progress' && job.accepted_quote_id" class="mb-4">
        <AppCard>
          <div class="flex items-center gap-2 text-green-600 font-semibold mb-3">
            <span>✓</span> Presupuesto aceptado
          </div>
          <AppButton
            variant="secondary"
            full
            @click="router.push(`/client/chat`)"
          >
            💬 Ir al chat con el profesional
          </AppButton>
        </AppCard>
      </div>

      <!-- Pending quotes -->
      <template v-if="job.status !== 'in_progress' && job.status !== 'cancelled'">
        <h2 class="text-base font-semibold text-dark mb-3">
          Presupuestos recibidos
          <span class="text-azul-gris font-normal text-sm ml-1">({{ pendingQuotes.length }})</span>
        </h2>

        <div v-if="!pendingQuotes.length" class="text-center py-8 text-azul-gris/60 text-sm">
          Todavía no recibiste presupuestos. Los profesionales te contactarán pronto.
        </div>

        <div v-else class="flex flex-col gap-3 mb-4">
          <AppCard v-for="quote in pendingQuotes" :key="quote.id">
            <div class="flex items-start gap-3">
              <button
                type="button"
                class="w-10 h-10 rounded-full bg-terracota/15 flex items-center justify-center font-bold text-terracota shrink-0 active:scale-95 transition-transform"
                @click="router.push(`/client/professionals/${quote.professional_id}`)"
              >
                {{ quote.professional?.full_name?.charAt(0) }}
              </button>
              <div class="flex-1 min-w-0">
                <button
                  type="button"
                  class="font-semibold text-dark text-sm hover:text-azul-acero transition-colors text-left"
                  @click="router.push(`/client/professionals/${quote.professional_id}`)"
                >
                  {{ quote.professional?.full_name }}
                </button>
                <p class="text-xs text-azul-gris">{{ quote.professional?.professional_title }}</p>
                <div class="flex items-center gap-1 text-xs mt-0.5">
                  <span class="text-amarillo">⭐</span>
                  <span class="text-azul-gris">{{ Number(quote.professional?.rating_avg ?? 0).toFixed(1) }}</span>
                </div>
              </div>
              <p class="text-lg font-bold text-azul-acero">{{ formatCurrency(quote.amount) }}</p>
            </div>
            <div v-if="quote.message" class="mt-3 text-sm text-azul-gris bg-crema rounded-lg p-3">
              {{ quote.message }}
            </div>
            <div class="flex items-center gap-3 mt-3 text-xs text-azul-gris">
              <span v-if="quote.estimated_start_date">🗓 {{ quote.estimated_start_date }}</span>
              <span v-if="quote.estimated_duration">⏱ {{ quote.estimated_duration }}</span>
            </div>
            <AppButton
              class="mt-3"
              full
              :loading="accepting === quote.id"
              @click="acceptQuote(quote.id, quote.professional_id)"
            >
              Aceptar presupuesto
            </AppButton>
          </AppCard>
        </div>
      </template>
    </template>
  </div>
</template>
