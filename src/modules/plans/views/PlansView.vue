<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'

const router = useRouter()
const auth = useAuthStore()

const isPro = computed(() => auth.isProfessional)

interface Row { label: string; free: string; premium: string }

// Filas del cuadro según el rol
const rows = computed<Row[]>(() => isPro.value
  ? [
      { label: 'Precio', free: '$0', premium: '$4.990/mes' },
      { label: 'Cantidad de rubros', free: '1', premium: 'Ilimitados' },
      { label: 'Trabajos simultáneos', free: '3', premium: 'Ilimitados' },
      { label: 'Visibilidad y alcance', free: 'Estándar', premium: 'Mayor' },
      { label: 'Comisión', free: 'Mayor', premium: 'Menor' },
      { label: 'Alertas de trabajo', free: 'No', premium: 'Sí' },
      { label: 'Métricas', free: 'No', premium: 'Sí' }
    ]
  : [
      { label: 'Precio', free: '$0', premium: '$4.990/mes' },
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
        class="mt-6 w-full bg-amarillo hover:bg-amarillo-dark text-dark font-bold py-3.5 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
        @click="() => {}"
      >
        ⚡ Suscribirme a Premium
      </button>

      <p class="text-center text-xs text-dark/50 mt-4">
        Pagos seguros con MercadoPago · Cancelá cuando quieras
      </p>
    </div>
  </div>
</template>