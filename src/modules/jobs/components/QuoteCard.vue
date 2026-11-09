<script setup lang="ts">
import { ref } from 'vue'
import { formatCurrency, formatEstimatedDate } from '@/shared/utils/formatters'
import AppIcon from '@/shared/components/AppIcon.vue'

// Presupuesto de un profesional, para que el cliente compare: quién es, cuánto
// cobra, cuándo puede ir y su mensaje (visible sin desplegar nada).
// Público: "Ver perfil" o "Elegir presupuesto" (va directo a confirmar y pagar).
// Directo: "Aceptar presupuesto".
interface QuoteLike {
  id: string
  amount: number
  message?: string | null
  estimated_start_date?: string | null
  professional?: {
    full_name?: string | null
    avatar_url?: string | null
    rating_avg?: number | null
    rating_count?: number | null
  } | null
}

defineProps<{
  quote: QuoteLike
  distanceKm?: number | null
  boosted?: boolean
  recommended?: boolean
  direct?: boolean
  accepting?: boolean
}>()

defineEmits<{ profile: []; choose: [] }>()

// El mensaje se ve en 2 líneas; tocándolo se lee completo
const expanded = ref(false)
</script>

<template>
  <article class="bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4 flex flex-col gap-3">
    <div v-if="boosted || recommended" class="flex gap-2">
      <span v-if="boosted" class="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-amarillo/30 text-dark"><AppIcon name="bolt" :size="10" class="stroke-[2.5]" />Destacado</span>
      <span v-if="recommended" class="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-green-600/10 text-green-700">
        <AppIcon name="check" :size="11" />
        Recomendado
      </span>
    </div>

    <!-- Profesional + precio -->
    <div class="flex items-center gap-3">
      <div class="w-11 h-11 rounded-full bg-terracota/15 text-terracota flex items-center justify-center font-bold overflow-hidden shrink-0">
        <img v-if="quote.professional?.avatar_url" :src="quote.professional.avatar_url" class="w-full h-full object-cover" alt="" />
        <template v-else>{{ quote.professional?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}</template>
      </div>
      <div class="flex-1 min-w-0">
        <p class="font-bold text-dark text-sm leading-tight truncate">{{ quote.professional?.full_name }}</p>
        <p class="text-xs text-azul-medio mt-0.5">
          <template v-if="quote.professional?.rating_count">
            <AppIcon name="star" :size="12" filled class="inline-block text-amarillo align-[-1px] mr-0.5" />
            <span class="font-medium text-dark">{{ Number(quote.professional.rating_avg ?? 0).toFixed(1) }}</span>
            ({{ quote.professional.rating_count }})
          </template>
          <template v-else>Sin reseñas todavía</template>
          <template v-if="distanceKm != null"> · a {{ distanceKm < 1 ? '<1' : distanceKm.toFixed(1).replace('.', ',') }} km</template>
          <template v-if="quote.estimated_start_date"> · Llega {{ formatEstimatedDate(quote.estimated_start_date) }}</template>
        </p>
      </div>
      <p class="text-lg font-bold text-azul-acero shrink-0">{{ formatCurrency(quote.amount) }}</p>
    </div>

    <!-- Mensaje del profesional -->
    <button
      v-if="quote.message"
      type="button"
      class="text-left text-sm text-azul-medio leading-relaxed border-l-2 border-azul-medio/20 pl-3"
      :class="expanded ? '' : 'line-clamp-2'"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      "{{ quote.message }}"
    </button>

    <!-- Acciones -->
    <div v-if="!direct" class="flex gap-2">
      <button
        type="button"
        class="flex-1 py-2.5 rounded-button border border-azul-acero text-azul-acero text-sm font-semibold active:scale-[0.99] transition-all hover:bg-azul-acero/5"
        @click="$emit('profile')"
      >
        Ver perfil
      </button>
      <button
        type="button"
        class="flex-1 py-2.5 rounded-button bg-azul-acero hover:bg-azul-acero-dark text-white text-sm font-semibold active:scale-[0.99] transition-all"
        @click="$emit('choose')"
      >
        Elegir presupuesto
      </button>
    </div>
    <button
      v-else
      type="button"
      class="w-full py-2.5 rounded-button bg-azul-acero hover:bg-azul-acero-dark text-white text-sm font-semibold active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
      :disabled="accepting"
      @click="$emit('choose')"
    >
      <svg v-if="accepting" class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
      Aceptar presupuesto
    </button>
  </article>
</template>
