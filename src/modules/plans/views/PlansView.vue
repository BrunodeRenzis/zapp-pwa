<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { getPremiumPlan, startPremiumCheckout } from '@/modules/plans/services/premium'
import type { Plan } from '@/types/database'

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const isPro = computed(() => auth.isProfessional)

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

// Filas del cuadro según el rol
const rows = computed<Row[]>(() => isPro.value
  ? [
      { label: 'Precio', free: '$0', premium: premiumPriceLabel.value },
      { label: 'Cantidad de rubros', free: '1', premium: 'Ilimitados' },
      { label: 'Trabajos simultáneos', free: '3', premium: 'Ilimitados' },
      { label: 'Visibilidad y alcance', free: 'Estándar', premium: 'Mayor' },
      { label: 'Comisión', free: 'Mayor', premium: 'Menor' },
      { label: 'Alertas de trabajo', free: 'No', premium: 'Sí' },
      { label: 'Métricas', free: 'No', premium: 'Sí' }
    ]
  : [
      { label: 'Precio', free: '$0', premium: premiumPriceLabel.value },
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
      <button class="inline-flex items-center gap-1 bg-terracota hover:bg-terracota-dark text-white text-sm font-semibold px-3.5 py-1.5 rounded-full active:scale-95 transition-all mb-5" @click="router.back()">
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
          <span class="text-center text-sm font-bold text-terracota">Premium</span>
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

      <!-- CTA -->
      <div
        v-if="auth.isPremium"
        class="mt-6 text-center text-sm font-semibold text-azul-acero bg-azul-acero/10 rounded-xl py-3"
      >
        ✓ Ya tenés Premium activo
      </div>
      <button
        v-else
        :disabled="loading"
        class="mt-6 w-full bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
        @click="onSubscribe"
      >
        <template v-if="loading">Redirigiendo a MercadoPago…</template>
        <template v-else>⚡ Suscribirme a Premium</template>
      </button>

      <p class="text-center text-xs text-dark/50 mt-4">
        Pagos seguros con MercadoPago · Cancelá cuando quieras
      </p>
    </div>
  </div>
</template>