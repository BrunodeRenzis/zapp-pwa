<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { Plan } from '@/types/database'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import AppButton from '@/shared/components/AppButton.vue'

const router = useRouter()
const auth = useAuthStore()

const plans = ref<Plan[]>([])
const loading = ref(true)

onMounted(async () => {
  const { data } = await supabase
    .from('plans')
    .select('*')
    .eq('is_active', true)
    .order('price', { ascending: true })
  plans.value = (data as Plan[]) ?? []
  loading.value = false
})

function isCurrentPlan(plan: Plan): boolean {
  // Si hay suscripción explícita, es la fuente de verdad
  if (auth.currentPlan) return auth.currentPlan.id === plan.id
  // Sin suscripción pero con premium activo (flag): marcar el plan pago, nunca el free
  if (auth.isPremium) {
    const cheapestPaid = [...plans.value].filter(p => p.price > 0).sort((a, b) => a.price - b.price)[0]
    return cheapestPaid ? plan.id === cheapestPaid.id : plan.price > 0
  }
  // No premium → el free es el actual
  return plan.price === 0
}

function formatPrice(price: number): string {
  if (price === 0) return 'Gratis'
  return `$${price.toLocaleString('es-AR')}`
}
</script>

<template>
  <div class="min-h-screen">
    <!-- Header -->
    <div class="bg-azul-acero px-4 pt-12 pb-8 text-white">
      <button class="flex items-center gap-1 text-white/70 text-sm mb-5" @click="router.back()">
        ← Volver
      </button>
      <h1 class="text-2xl font-bold leading-tight">Elegí tu plan</h1>
      <p class="text-white/70 text-sm mt-1">Potenciá tu experiencia en Zapp</p>
    </div>

    <!-- Cards -->
    <div class="px-4 py-6 flex flex-col gap-4">
      <AppSpinner v-if="loading" class="py-12" />

      <template v-else>
        <!-- Ordenar: premium primero -->
        <template v-for="plan in [...plans].sort((a, b) => b.price - a.price)" :key="plan.id">

          <!-- PREMIUM -->
          <div
            v-if="plan.price > 0"
            class="rounded-2xl overflow-hidden shadow-lg"
          >
            <!-- Top band -->
            <div class="bg-amarillo px-5 py-2 flex items-center justify-between">
              <span class="text-xs font-bold text-dark">⚡ Más popular</span>
              <span v-if="isCurrentPlan(plan)" class="text-xs font-bold text-dark bg-dark/10 px-2 py-0.5 rounded-full">
                Plan actual
              </span>
            </div>

            <!-- Body -->
            <div class="bg-azul-acero text-white px-5 py-5">
              <div class="flex items-end gap-1 mb-1">
                <span class="text-3xl font-bold">{{ formatPrice(plan.price) }}</span>
                <span class="text-white/60 text-sm mb-1">/mes</span>
              </div>
              <p class="text-sm font-semibold mb-0.5">{{ plan.name }}</p>
              <p class="text-white/60 text-xs mb-5">{{ plan.description }}</p>

              <ul class="flex flex-col gap-2.5 mb-6">
                <li
                  v-for="feature in plan.features"
                  :key="feature"
                  class="flex items-start gap-2.5 text-sm"
                >
                  <span class="text-amarillo font-bold shrink-0 mt-0.5">✓</span>
                  <span>{{ feature }}</span>
                </li>
              </ul>

              <AppButton
                v-if="!isCurrentPlan(plan)"
                full
                size="lg"
                class="!bg-amarillo !text-dark hover:!bg-amarillo-dark font-bold"
                @click="() => {}"
              >
                Suscribirme
              </AppButton>
              <div v-else class="w-full py-3 text-center text-sm font-semibold text-white/60 border border-white/20 rounded-xl">
                ✓ Tu plan actual
              </div>
            </div>
          </div>

          <!-- FREE -->
          <div
            v-else
            class="bg-white rounded-2xl border border-azul-medio/20 px-5 py-5 shadow-sm"
          >
            <div class="flex items-start justify-between mb-1">
              <span class="text-2xl font-bold text-dark">{{ formatPrice(plan.price) }}</span>
              <span v-if="isCurrentPlan(plan)" class="text-xs font-semibold text-azul-acero bg-azul-acero/10 px-2.5 py-1 rounded-full">
                Plan actual
              </span>
            </div>
            <p class="text-sm font-semibold text-dark mb-0.5">{{ plan.name }}</p>
            <p class="text-azul-medio text-xs mb-5">{{ plan.description }}</p>

            <ul class="flex flex-col gap-2.5 mb-6">
              <li
                v-for="feature in plan.features"
                :key="feature"
                class="flex items-start gap-2.5 text-sm text-azul-medio"
              >
                <span class="text-azul-acero font-bold shrink-0 mt-0.5">✓</span>
                <span>{{ feature }}</span>
              </li>
            </ul>

            <div
              v-if="isCurrentPlan(plan)"
              class="w-full py-3 text-center text-sm font-semibold text-azul-medio border border-azul-medio/20 rounded-xl"
            >
              Tu plan actual
            </div>
          </div>
        </template>
      </template>

      <!-- Footer -->
      <p class="text-center text-xs text-azul-medio pb-4">
        Pagos seguros con MercadoPago · Cancelá cuando quieras
      </p>
    </div>
  </div>
</template>
