<script setup lang="ts">
import AppSubHeader from '@/shared/components/AppSubHeader.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { openCheckout } from '@/lib/platform'
import { useAuthStore, FREE_PLAN } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { usePlatformFee } from '@/shared/composables/usePlatformFee'
import { formatCurrency, formatDate } from '@/shared/utils/formatters'
import { getPremiumPlan, startPremiumCheckout, cancelSubscription } from '@/modules/plans/services/premium'
import { isPaymentSimulationEnabled, simulatePayment } from '@/lib/paymentSimulation'
import type { Plan } from '@/types/database'

const auth = useAuthStore()
const router = useRouter()
const toast = useToast()
const { rates, loadFee } = usePlatformFee()

const isPro = computed(() => auth.isProfessional)
const profileRoute = computed(() => isPro.value ? '/professional/profile' : '/client/profile')

const activeSubscription = computed(() => auth.currentPlan ? auth.subscription : null)
const isCancelled = computed(() => activeSubscription.value?.status === 'cancelled')
const confirmingCancel = ref(false)
const cancelling = ref(false)

async function onCancel() {
  if (cancelling.value || !activeSubscription.value) return
  cancelling.value = true
  try {
    await cancelSubscription()
    await auth.fetchPlan()
    confirmingCancel.value = false
    toast.success(`Cancelaste tu suscripción. Seguís con Premium hasta el ${formatDate(activeSubscription.value!.ends_at!)}.`)
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'No pudimos cancelar la suscripción.')
  } finally {
    cancelling.value = false
  }
}

const premiumPlan = ref<Plan | null>(null)
const loading = ref(false)

const premiumPriceLabel = computed(() =>
  premiumPlan.value
    ? `${formatCurrency(premiumPlan.value.price)}/mes`
    : `${formatCurrency(4990)}/mes`
)

onMounted(async () => {
  loadFee()
  try {
    premiumPlan.value = await getPremiumPlan(isPro.value)
  } catch {
  }
})

async function onSubscribe() {
  if (loading.value) return
  loading.value = true
  try {
    if (!premiumPlan.value) premiumPlan.value = await getPremiumPlan(isPro.value)
    if (!premiumPlan.value) throw new Error('No encontramos el plan Premium.')

    const initPoint = await startPremiumCheckout(premiumPlan.value.id)
    if (await openCheckout(initPoint) === 'closed') {
      await onCheckoutClosed()
      loading.value = false
    }
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'No pudimos iniciar el pago.')
    loading.value = false
  }
}

const simulationEnabled = ref(false)
const simulating = ref(false)
isPaymentSimulationEnabled().then((enabled) => { simulationEnabled.value = enabled }).catch(() => {})

async function onSimulate() {
  if (loading.value) return
  loading.value = true
  simulating.value = true
  try {
    if (!premiumPlan.value) premiumPlan.value = await getPremiumPlan(isPro.value)
    if (!premiumPlan.value) throw new Error('No encontramos el plan Premium.')
    const paymentId = await simulatePayment('create-preference', { plan_id: premiumPlan.value.id })
    router.push({ path: `${isPro.value ? '/professional' : '/client'}/plans/checkout/success`, query: { payment_id: paymentId } })
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'No se pudo simular el pago.')
    loading.value = false
    simulating.value = false
  }
}

async function onCheckoutClosed() {
  for (let i = 0; i < 4; i++) {
    await Promise.all([auth.fetchProfile(), auth.fetchPlan()])
    if (auth.isPremium) {
      return router.push(`${isPro.value ? '/professional' : '/client'}/plans/checkout/success`)
    }
    await new Promise((r) => setTimeout(r, 1500))
  }
  toast.info('Si ya pagaste, tu Premium se activa en unos instantes.')
}

interface Row { label: string; free: string; premium: string }

const UNLIMITED_FROM = 999
function limitLabel(value: number | null | undefined, fallback: string): string {
  if (value == null) return fallback
  return value >= UNLIMITED_FROM ? 'Ilimitados' : String(value)
}

const rows = computed<Row[]>(() => isPro.value
  ? [
      { label: 'Precio', free: formatCurrency(0), premium: premiumPriceLabel.value },
      { label: 'Cantidad de rubros', free: String(FREE_PLAN.max_professional_categories), premium: limitLabel(premiumPlan.value?.max_professional_categories, '10') },
      { label: 'Trabajos simultáneos', free: String(FREE_PLAN.max_active_jobs), premium: limitLabel(premiumPlan.value?.max_active_jobs, 'Ilimitados') },
      { label: 'Visibilidad y alcance', free: 'Estándar', premium: 'Mayor' },
      { label: 'Comisión', free: `${rates.value.base}%`, premium: `${rates.value.premium}%` },
      { label: 'Métricas', free: 'No', premium: 'Sí' },
      { label: 'Ocultar trabajos de la galería', free: 'No', premium: 'Sí' }
    ]
  : [
      { label: 'Precio', free: formatCurrency(0), premium: premiumPriceLabel.value },
      { label: 'Trabajos publicados a la vez', free: String(FREE_PLAN.max_active_jobs), premium: limitLabel(premiumPlan.value?.max_active_jobs, 'Ilimitados') },
      { label: 'Contactar profesional directo', free: 'No', premium: 'Sí' },
      { label: 'Marcar trabajo como urgente', free: 'No', premium: 'Sí' },
      { label: 'Publicidad', free: 'Sí', premium: 'No' },
      { label: 'Soporte', free: 'Estándar', premium: 'Prioritario' }
    ]
)
</script>

<template>
  <div class="h-full flex flex-col">
    <AppSubHeader title="Planes" :fallback="profileRoute" />

    <div class="relative flex-1 min-h-0 overflow-y-auto px-4 py-5">
      <p class="text-sm text-azul-medio mb-4">Potenciá tu experiencia en Zapp</p>
      <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10 px-4">
        <div class="grid grid-cols-[1.5fr_1fr_1fr] py-3.5 border-b border-azul-gris/10">
          <span class="text-sm font-bold text-terracota">{{ isPro ? 'Profesional' : 'Cliente' }}</span>
          <span class="text-center text-sm font-bold text-terracota">Gratis</span>
          <span class="flex items-center justify-center gap-1 text-sm font-bold text-terracota"><AppIcon name="bolt" :size="14" />Premium</span>
        </div>

        <div
          v-for="(row, i) in rows"
          :key="row.label"
          class="grid grid-cols-[1.5fr_1fr_1fr] items-center py-3.5"
          :class="i < rows.length - 1 ? 'border-b border-azul-gris/10' : ''"
        >
          <span class="text-sm font-medium text-dark">{{ row.label }}</span>
          <span class="text-center text-sm text-azul-medio">{{ row.free }}</span>
          <span class="text-center text-sm font-semibold text-dark">{{ row.premium }}</span>
        </div>
      </div>

      <section v-if="activeSubscription" class="mt-6 bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4">
        <div class="flex items-center justify-between gap-2">
          <h2 class="flex items-center gap-1.5 text-sm font-bold text-dark"><AppIcon name="bolt" :size="14" />Mi suscripción · {{ activeSubscription.plan?.name ?? 'Premium' }}</h2>
          <span
            class="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0"
            :class="isCancelled ? 'bg-azul-medio/10 text-azul-medio' : 'bg-green-600 text-white'"
          >
            {{ isCancelled ? 'Cancelada' : 'Activa' }}
          </span>
        </div>
        <dl class="mt-3 text-sm flex flex-col gap-1">
          <div class="flex justify-between">
            <dt class="text-azul-medio">Suscripto desde</dt>
            <dd class="font-medium text-dark">{{ formatDate(activeSubscription.starts_at) }}</dd>
          </div>
          <div class="flex justify-between">
            <dt class="text-azul-medio">{{ isCancelled ? 'Premium hasta' : 'Vence el' }}</dt>
            <dd class="font-medium text-dark">{{ formatDate(activeSubscription.ends_at!) }}</dd>
          </div>
        </dl>
        <p class="text-xs text-azul-medio mt-2 leading-relaxed">
          {{ isCancelled
            ? 'No se renueva: al vencer volvés al plan gratuito. Si querés seguir, renovala.'
            : 'Para seguir con Premium, renovala antes del vencimiento. Los días se suman, no se pierden.' }}
        </p>

        <button
          :disabled="loading"
          class="mt-4 w-full bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          @click="onSubscribe"
        >
          <template v-if="loading">Redirigiendo a MercadoPago…</template>
          <template v-else><AppIcon name="bolt" :size="16" />Renovar 30 días ({{ premiumPriceLabel.replace('/mes', '') }})</template>
        </button>

        <template v-if="!isCancelled">
          <button
            v-if="!confirmingCancel"
            class="mt-2 w-full text-sm font-semibold text-terracota py-2 hover:underline"
            @click="confirmingCancel = true"
          >
            Cancelar suscripción
          </button>
          <div v-else class="mt-3 rounded-xl bg-terracota/10 border border-terracota/30 p-3 text-sm text-dark">
            <p>¿Seguro? Vas a seguir con Premium hasta el <strong>{{ formatDate(activeSubscription.ends_at!) }}</strong> y después no se renueva.</p>
            <div class="flex gap-2 mt-3">
              <button class="flex-1 bg-white border border-azul-medio/25 font-semibold py-2 rounded-button" @click="confirmingCancel = false">
                Volver
              </button>
              <button
                :disabled="cancelling"
                class="flex-1 bg-terracota hover:bg-terracota-dark text-white font-semibold py-2 rounded-button disabled:opacity-60"
                @click="onCancel"
              >
                {{ cancelling ? 'Cancelando…' : 'Sí, cancelar' }}
              </button>
            </div>
          </div>
        </template>
      </section>

      <div
        v-else-if="auth.isPremium"
        class="mt-6 flex items-center justify-center gap-1.5 text-sm font-semibold text-azul-acero bg-azul-acero/10 rounded-xl py-3"
      >
        <AppIcon name="bolt" :size="16" />
        Ya tenés Premium activo
      </div>

      <button
        v-else
        :disabled="loading"
        class="mt-6 w-full bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
        @click="onSubscribe"
      >
        <template v-if="loading && !simulating">Redirigiendo a MercadoPago…</template>
        <template v-else><AppIcon name="bolt" :size="18" />Suscribirme a Premium</template>
      </button>
      <button
        v-if="simulationEnabled && !activeSubscription && !auth.isPremium"
        :disabled="loading"
        class="mt-2 w-full text-sm font-semibold text-azul-medio py-2 hover:underline disabled:opacity-50"
        @click="onSimulate"
      >
        {{ simulating ? 'Simulando el pago…' : 'Simular pago aprobado (demo)' }}
      </button>

      <p class="text-center text-xs text-azul-medio mt-4">
        Pagos seguros con MercadoPago · Pagás de a 30 días, sin renovación automática · Cancelá cuando quieras
      </p>
    </div>
  </div>
</template>