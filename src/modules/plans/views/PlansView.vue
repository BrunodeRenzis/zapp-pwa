<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore, FREE_PLAN } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { usePlatformFee } from '@/shared/composables/usePlatformFee'
import { formatDate } from '@/shared/utils/formatters'
import { getPremiumPlan, startPremiumCheckout, cancelSubscription } from '@/modules/plans/services/premium'
import type { Plan } from '@/types/database'

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()
const { rates, loadFee } = usePlatformFee()

const isPro = computed(() => auth.isProfessional)

// Suscripción vigente (activa o cancelada pero todavía sin vencer)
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

// Plan Premium según el rol (se busca al montar para tener su id y precio)
const premiumPlan = ref<Plan | null>(null)
const loading = ref(false)

// Precio real del plan, formateado (ej. "$4.999/mes"). Cae al hardcodeado si aún no cargó.
const premiumPriceLabel = computed(() =>
  premiumPlan.value
    ? `$${new Intl.NumberFormat('es-AR').format(premiumPlan.value.price)}/mes`
    : '$4.990/mes'
)

onMounted(async () => {
  loadFee()
  try {
    premiumPlan.value = await getPremiumPlan(isPro.value)
  } catch {
    // silencioso: si falla, onSubscribe lo reintenta y avisa
  }
})

// Inicia el checkout: crea la preferencia (Edge Function) y redirige a MercadoPago
async function onSubscribe() {
  if (loading.value) return
  loading.value = true
  try {
    if (!premiumPlan.value) premiumPlan.value = await getPremiumPlan(isPro.value)
    if (!premiumPlan.value) throw new Error('No encontramos el plan Premium.')

    const initPoint = await startPremiumCheckout(premiumPlan.value.id)
    window.location.href = initPoint // salimos hacia MercadoPago
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'No pudimos iniciar el pago.')
    loading.value = false // en éxito no reseteamos porque ya navegamos afuera
  }
}

interface Row { label: string; free: string; premium: string }

// Los límites salen de los planes reales (gratuito: FREE_PLAN; Premium: el plan
// de la base) para que el cuadro no se desincronice. 999 o más se muestra como
// "Ilimitados"; mientras el plan no cargó, se usa el valor por defecto.
const UNLIMITED_FROM = 999
function limitLabel(value: number | null | undefined, fallback: string): string {
  if (value == null) return fallback
  return value >= UNLIMITED_FROM ? 'Ilimitados' : String(value)
}

// Filas del cuadro según el rol
const rows = computed<Row[]>(() => isPro.value
  ? [
      { label: 'Precio', free: '$0', premium: premiumPriceLabel.value },
      { label: 'Cantidad de rubros', free: String(FREE_PLAN.max_professional_categories), premium: limitLabel(premiumPlan.value?.max_professional_categories, '10') },
      { label: 'Trabajos simultáneos', free: String(FREE_PLAN.max_active_jobs), premium: limitLabel(premiumPlan.value?.max_active_jobs, 'Ilimitados') },
      { label: 'Visibilidad y alcance', free: 'Estándar', premium: 'Mayor' },
      { label: 'Comisión', free: `${rates.value.base}%`, premium: `${rates.value.premium}%` },
      { label: 'Alertas de trabajo', free: 'No', premium: 'Sí' },
      { label: 'Métricas', free: 'No', premium: 'Sí' }
    ]
  : [
      { label: 'Precio', free: '$0', premium: premiumPriceLabel.value },
      { label: 'Trabajos publicados a la vez', free: String(FREE_PLAN.max_active_jobs), premium: limitLabel(premiumPlan.value?.max_active_jobs, 'Ilimitados') },
      { label: 'Contactar profesional directo', free: 'No', premium: 'Sí' },
      { label: 'Publicidad', free: 'Sí', premium: 'No' },
      { label: 'Soporte', free: 'Estándar', premium: 'Prioritario' },
      { label: 'Seguro de garantía', free: 'No', premium: 'Sí' }
    ]
)
</script>

<template>
  <div>
    <!-- Header -->
    <div class="bg-azul-acero px-4 pt-6 pb-8 text-white">
      <button class="inline-flex items-center gap-1 bg-terracota hover:bg-terracota-dark text-white text-sm font-semibold px-3.5 py-1.5 rounded-button active:scale-95 transition-all mb-5" @click="router.back()">
        ← Volver
      </button>
      <h1 class="text-2xl font-bold leading-tight">Elegí tu plan</h1>
      <p class="text-white/70 text-sm mt-1">Potenciá tu experiencia en Zapp</p>
    </div>

    <div class="px-4 py-6">
      <!-- Cuadro comparativo -->
      <div class="bg-white rounded-2xl border border-dark/10 px-4 shadow-sm">
        <!-- Encabezado -->
        <div class="grid grid-cols-[1.5fr_1fr_1fr] py-3.5 border-b border-dark/10">
          <span class="text-sm font-bold text-terracota">{{ isPro ? 'Profesional' : 'Cliente' }}</span>
          <span class="text-center text-sm font-bold text-terracota">Gratis</span>
          <span class="text-center text-sm font-bold text-terracota">⚡ Premium</span>
        </div>

        <!-- Filas -->
        <div
          v-for="(row, i) in rows"
          :key="row.label"
          class="grid grid-cols-[1.5fr_1fr_1fr] items-center py-3.5"
          :class="i < rows.length - 1 ? 'border-b border-dark/8' : ''"
        >
          <span class="text-sm font-medium text-dark">{{ row.label }}</span>
          <span class="text-center text-sm text-dark/55">{{ row.free }}</span>
          <span class="text-center text-sm font-semibold text-dark">{{ row.premium }}</span>
        </div>
      </div>

      <!-- Mi suscripción (vigente) -->
      <section v-if="activeSubscription" class="mt-6 bg-white rounded-2xl border border-dark/10 p-4 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-dark">⚡ Mi suscripción · {{ activeSubscription.plan?.name ?? 'Premium' }}</h2>
          <span
            class="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0"
            :class="isCancelled ? 'bg-dark/10 text-dark/60' : 'bg-green-600 text-white'"
          >
            {{ isCancelled ? 'Cancelada' : 'Activa' }}
          </span>
        </div>
        <dl class="mt-3 text-sm flex flex-col gap-1">
          <div class="flex justify-between">
            <dt class="text-dark/60">Suscripto desde</dt>
            <dd class="font-medium text-dark">{{ formatDate(activeSubscription.starts_at) }}</dd>
          </div>
          <div class="flex justify-between">
            <dt class="text-dark/60">{{ isCancelled ? 'Premium hasta' : 'Vence el' }}</dt>
            <dd class="font-medium text-dark">{{ formatDate(activeSubscription.ends_at!) }}</dd>
          </div>
        </dl>
        <p class="text-xs text-dark/50 mt-2 leading-relaxed">
          {{ isCancelled
            ? 'No se renueva: al vencer volvés al plan gratuito. Si querés seguir, renovala.'
            : 'Para seguir con Premium, renovala antes del vencimiento. Los días se suman, no se pierden.' }}
        </p>

        <button
          :disabled="loading"
          class="mt-4 w-full bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3 rounded-button transition-colors active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
          @click="onSubscribe"
        >
          {{ loading ? 'Redirigiendo a MercadoPago…' : `⚡ Renovar 30 días (${premiumPriceLabel.replace('/mes', '')})` }}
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
              <button class="flex-1 bg-white border border-dark/15 font-semibold py-2 rounded-button" @click="confirmingCancel = false">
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

      <!-- Premium otorgado sin suscripción -->
      <div
        v-else-if="auth.isPremium"
        class="mt-6 text-center text-sm font-semibold text-azul-acero bg-azul-acero/10 rounded-xl py-3"
      >
        ⚡ Ya tenés Premium activo
      </div>

      <button
        v-else
        :disabled="loading"
        class="mt-6 w-full bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3.5 rounded-button transition-colors active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
        @click="onSubscribe"
      >
        <template v-if="loading">Redirigiendo a MercadoPago…</template>
        <template v-else>⚡ Suscribirme a Premium</template>
      </button>

      <p class="text-center text-xs text-dark/50 mt-4">
        Pagos seguros con MercadoPago · Pagás de a 30 días, sin renovación automática · Cancelá cuando quieras
      </p>
    </div>
  </div>
</template>