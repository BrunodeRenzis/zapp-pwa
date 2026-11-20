<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { fetchProMetrics, type ProMetrics } from '@/modules/metrics/services/metrics'
import { formatCurrency } from '@/shared/utils/formatters'
import { toSpanishError } from '@/lib/errorMessages'
import type { IconName } from '@/shared/utils/icons'
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import AppSegmented from '@/shared/components/AppSegmented.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppIcon from '@/shared/components/AppIcon.vue'

const auth = useAuthStore()
const router = useRouter()

const PERIODS = [
  { value: '30', label: '30 días' },
  { value: '90', label: '90 días' },
  { value: 'all', label: 'Siempre' }
]
const period = ref('30')
const days = computed(() => (period.value === 'all' ? null : Number(period.value)))

const metrics = ref<ProMetrics | null>(null)
const loading = ref(true)
const error = ref('')
let request = 0

async function load() {
  if (!auth.isPremium) {
    loading.value = false
    return
  }
  const current = ++request
  loading.value = true
  error.value = ''
  try {
    const data = await fetchProMetrics(days.value)
    if (current === request) metrics.value = data
  } catch (e) {
    if (current === request) error.value = toSpanishError(e instanceof Error ? e.message : '')
  } finally {
    if (current === request) loading.value = false
  }
}

watch([days, () => auth.isPremium], load, { immediate: true })

const periodText = computed(() => (days.value ? `los ${days.value} días anteriores` : ''))

const sentDelta = computed(() => {
  const m = metrics.value
  if (!m || m.enviados_antes == null || !days.value) return null
  const diff = m.enviados - m.enviados_antes
  if (diff === 0) return { text: `Igual que ${periodText.value}`, cls: 'text-azul-medio' }
  return diff > 0
    ? { text: `${diff} más que ${periodText.value}`, cls: 'text-green-700' }
    : { text: `${-diff} menos que ${periodText.value}`, cls: 'text-azul-medio' }
})

const hireRate = computed(() => {
  const m = metrics.value
  return m && m.enviados ? Math.round((m.contratados / m.enviados) * 100) : null
})

const averagePayout = computed(() => {
  const m = metrics.value
  return m && m.cobros ? m.cobrado / m.cobros : null
})

function hoursLabel(h: number | null): string {
  if (h == null) return '—'
  if (h < 1) return 'Menos de 1 h'
  if (h < 48) return `${Math.round(h)} h`
  return `${Math.round(h / 24)} días`
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const weeks = computed(() => {
  const list = metrics.value?.semanas ?? []
  const max = Math.max(1, ...list.map(w => w.enviados))
  return list.map(w => ({
    ...w,
    label: `${w.inicio.slice(8, 10)}/${w.inicio.slice(5, 7)}`,
    day: Number(w.inicio.slice(8, 10)),
    month: MONTHS[Number(w.inicio.slice(5, 7)) - 1],
    sentHeight: w.enviados ? Math.max(6, (w.enviados / max) * 100) : 0,
    hiredHeight: w.contratados ? Math.max(6, (w.contratados / max) * 100) : 0
  }))
})
const weeksEmpty = computed(() => weeks.value.every(w => w.enviados === 0))

const details = computed<{ icon: IconName; label: string; value: string }[]>(() => {
  const m = metrics.value
  if (!m) return []
  return [
    { icon: 'clock', label: 'Tardás en responder, en promedio', value: hoursLabel(m.respuesta_horas) },
    { icon: 'send', label: 'Pedidos directos recibidos', value: String(m.directos) },
    { icon: 'heart', label: 'Clientes que te guardaron como favorito', value: String(m.favoritos) }
  ]
})
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title="Mis métricas" fallback="/professional/profile" />

    <div v-if="!auth.isPremium" class="flex-1 px-4 py-8">
      <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-6 flex flex-col items-center text-center">
        <span class="w-14 h-14 rounded-full bg-amarillo/15 text-amber-700 flex items-center justify-center mb-3">
          <AppIcon name="lock" :size="28" />
        </span>
        <h2 class="text-lg font-bold text-dark">Las métricas son una función Premium</h2>
        <p class="text-sm text-azul-medio mt-2 leading-relaxed">
          Mirá cuántos presupuestos te aceptan, cuánto tardás en responder y cuánto cobraste.
        </p>
        <AppButton full size="lg" class="mt-5" @click="router.push('/professional/plans')">
          <AppIcon name="bolt" :size="18" />
          Conocer Premium
        </AppButton>
      </div>
    </div>

    <div v-else class="relative flex-1 min-h-0 overflow-y-auto px-4 py-5 flex flex-col gap-4">
      <AppSegmented v-model="period" :options="PERIODS" label="Período de las métricas" />

      <AppSpinner v-if="loading && !metrics" class="py-16" />

      <div v-else-if="error && !metrics" class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-6 text-center" role="alert">
        <p class="text-sm text-dark">{{ error }}</p>
        <AppButton variant="secondary" class="mt-4" @click="load">Reintentar</AppButton>
      </div>

      <template v-else-if="metrics">
        <p v-if="error" class="text-xs text-red-600 px-1" role="alert">{{ error }}</p>

        <dl class="grid grid-cols-2 gap-3 transition-opacity" :class="loading ? 'opacity-60' : ''" :aria-busy="loading">
          <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-3.5">
            <dt class="text-xs text-azul-medio">Presupuestos enviados</dt>
            <dd class="text-2xl font-bold text-azul-acero mt-1">{{ metrics.enviados }}</dd>
            <dd v-if="sentDelta" class="text-[11px] mt-0.5 leading-snug" :class="sentDelta.cls">{{ sentDelta.text }}</dd>
          </div>
          <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-3.5">
            <dt class="text-xs text-azul-medio">Te contrataron</dt>
            <dd class="text-2xl font-bold text-azul-acero mt-1">{{ hireRate == null ? '—' : `${hireRate}%` }}</dd>
            <dd class="text-[11px] text-azul-medio mt-0.5 leading-snug">{{ metrics.contratados }} de {{ metrics.enviados }} presupuestos</dd>
          </div>
          <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-3.5">
            <dt class="text-xs text-azul-medio">Trabajos terminados</dt>
            <dd class="text-2xl font-bold text-azul-acero mt-1">{{ metrics.terminados }}</dd>
            <dd class="text-[11px] text-azul-medio mt-0.5 leading-snug">
              {{ metrics.en_curso ? `${metrics.en_curso} en curso ahora` : 'Ninguno en curso ahora' }}
            </dd>
          </div>
          <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-3.5">
            <dt class="text-xs text-azul-medio">Cobrado</dt>
            <dd class="text-xl font-bold text-azul-acero mt-1.5 truncate">{{ formatCurrency(metrics.cobrado) }}</dd>
            <dd class="text-[11px] text-azul-medio mt-0.5 leading-snug">
              {{ averagePayout == null ? 'Sin cobros en el período' : `Promedio: ${formatCurrency(averagePayout)} por trabajo` }}
            </dd>
          </div>
        </dl>

        <section class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4 overflow-hidden shrink-0" aria-labelledby="metricas-semanas">
          <h2 id="metricas-semanas" class="text-sm font-semibold text-dark">Presupuestos por semana</h2>
          <p class="text-xs text-azul-medio">Últimas 8 semanas</p>

          <div class="mt-4 h-28 flex items-end gap-2 border-b border-azul-gris/10" aria-hidden="true">
            <div v-for="w in weeks" :key="w.inicio" class="flex-1 h-full flex items-end justify-center gap-0.5">
              <span class="w-2.5 rounded-t-sm bg-azul-acero" :style="{ height: `${w.sentHeight}%` }" />
              <span class="w-2.5 rounded-t-sm bg-amarillo" :style="{ height: `${w.hiredHeight}%` }" />
            </div>
          </div>
          <div class="mt-1 flex gap-2" aria-hidden="true">
            <span v-for="w in weeks" :key="w.inicio" class="flex-1 min-w-0 text-center text-[10px] leading-tight text-azul-medio">
              <span class="block font-semibold text-dark">{{ w.day }}</span>
              <span class="block">{{ w.month }}</span>
            </span>
          </div>
          <p v-if="weeksEmpty" class="text-xs text-azul-medio mt-3">No enviaste presupuestos en estas semanas.</p>
          <div class="flex gap-4 mt-3 text-xs text-azul-medio" aria-hidden="true">
            <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-azul-acero" />Enviados</span>
            <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-amarillo" />Te contrataron</span>
          </div>

          <div class="sr-only">
            <table>
              <caption>Presupuestos enviados y contratados por semana</caption>
              <thead><tr><th scope="col">Semana del</th><th scope="col">Enviados</th><th scope="col">Te contrataron</th></tr></thead>
              <tbody>
                <tr v-for="w in weeks" :key="w.inicio"><th scope="row">{{ w.label }}</th><td>{{ w.enviados }}</td><td>{{ w.contratados }}</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <dl class="bg-white rounded-xl shadow-sm border border-azul-gris/10 px-4 divide-y divide-azul-gris/10">
          <div v-for="d in details" :key="d.label" class="flex items-center gap-3 py-3">
            <span class="w-8 h-8 rounded-lg bg-azul-acero/10 text-azul-acero flex items-center justify-center shrink-0">
              <AppIcon :name="d.icon" :size="16" />
            </span>
            <dt class="flex-1 min-w-0 text-sm text-dark">{{ d.label }}</dt>
            <dd class="text-sm font-semibold text-dark shrink-0">{{ d.value }}</dd>
          </div>
        </dl>

        <p class="text-xs text-azul-medio leading-relaxed px-1">
          "Te contrataron" cuenta los presupuestos que el cliente pagó. "Cobrado" es lo que ya se te liberó, con la comisión descontada. Los favoritos son el total de siempre.
        </p>
      </template>
    </div>
  </div>
</template>
