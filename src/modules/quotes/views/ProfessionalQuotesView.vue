<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { formatCurrency, timeAgo, quoteStatusLabel, jobStatusLabel } from '@/shared/utils/formatters'
import type { JobQuote } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppBadge from '@/shared/components/AppBadge.vue'

const router = useRouter()
const auth = useAuthStore()
const quotes = ref<JobQuote[]>([])
const loading = ref(true)

onMounted(async () => {
  if (!auth.user?.id) return
  const { data } = await supabase
    .from('job_quotes')
    .select(`
      *,
      job:jobs(id, title, city, province, status, category:service_categories(name))
    `)
    .eq('professional_id', auth.user.id)
    .order('created_at', { ascending: false })
  quotes.value = (data as JobQuote[]) ?? []
  loading.value = false
})

const statusColor: Record<string, string> = {
  pending: 'azul-gris',
  accepted: 'green',
  rejected: 'red',
  withdrawn: 'gray'
}
</script>

<template>
  <div class="px-4 py-6">
    <div class="mb-6">
      <h1 class="text-xl font-bold text-dark">Mis presupuestos</h1>
      <p class="text-sm text-azul-gris">Trabajos a los que cotizaste</p>
    </div>

    <AppSpinner v-if="loading" class="py-12" />

    <div v-else-if="!quotes.length" class="text-center py-16">
      <span class="text-6xl block mb-4">📋</span>
      <p class="font-semibold text-dark">Todavía no enviaste presupuestos</p>
      <p class="text-sm text-azul-gris mt-1">Encontrá trabajos en el feed y enviá tu cotización</p>
    </div>

    <div v-else class="flex flex-col gap-3">
      <AppCard
        v-for="quote in quotes"
        :key="quote.id"
        class="cursor-pointer active:scale-[0.99] transition-all"
        @click="router.push(`/professional/jobs/${quote.job_id}`)"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex-1 min-w-0">
            <p class="font-semibold text-dark text-sm truncate">{{ (quote as any).job?.title }}</p>
            <p class="text-xs text-azul-gris">{{ (quote as any).job?.category?.name }} · {{ (quote as any).job?.city }}</p>
          </div>
          <p class="text-base font-bold text-azul-acero shrink-0">{{ formatCurrency(quote.amount) }}</p>
        </div>

        <div class="flex items-center gap-2 mt-3">
          <AppBadge :color="statusColor[quote.status] as any">
            {{ quoteStatusLabel(quote.status) }}
          </AppBadge>
          <span class="text-xs text-azul-gris/50">{{ timeAgo(quote.created_at) }}</span>
          <span v-if="(quote as any).job" class="ml-auto text-xs text-azul-gris/60">
            Trabajo: {{ jobStatusLabel((quote as any).job.status) }}
          </span>
        </div>

        <div v-if="quote.status === 'accepted'" class="mt-3 p-2 bg-green-50 rounded-lg text-xs text-green-700 font-medium">
          ✅ ¡Presupuesto aceptado! Coordiná con el cliente por el chat.
        </div>
      </AppCard>
    </div>
  </div>
</template>
