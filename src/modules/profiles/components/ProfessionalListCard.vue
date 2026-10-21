<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { ProfessionalSummary } from '@/modules/favorites/services/favorites'
import FavoriteButton from '@/modules/favorites/components/FavoriteButton.vue'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import VerifiedIcon from '@/assets/icons/VerifiedIcon.vue'

// Tarjeta de un profesional (búsqueda y favoritos). El área que abre el perfil
// y el ♥ son botones separados: un botón dentro de otro es HTML inválido.
withDefaults(defineProps<{
  professional: ProfessionalSummary
  subtitle?: string
  distanceKm?: number | null
  showFavorite?: boolean
}>(), { distanceKm: null, showFavorite: true })

const router = useRouter()
</script>

<template>
  <div class="flex items-center bg-white rounded-2xl border border-azul-medio/10 shadow-[0_1px_3px_rgba(30,42,53,0.06)] pr-2">
    <button
      type="button"
      class="flex items-center gap-3 flex-1 min-w-0 p-3.5 text-left active:scale-[0.99] transition-all"
      @click="router.push(`/client/professionals/${professional.id}`)"
    >
      <div class="w-12 h-12 rounded-full bg-azul-medio/10 flex items-center justify-center shrink-0 overflow-hidden">
        <img v-if="professional.avatar_url" :src="professional.avatar_url" class="w-full h-full object-cover" alt="" />
        <span v-else class="text-azul-medio font-bold">{{ professional.full_name?.charAt(0)?.toUpperCase() }}</span>
      </div>

      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-1.5">
          <p class="font-bold text-dark text-sm leading-tight truncate">{{ professional.full_name }}</p>
          <VerifiedIcon v-if="professional.is_verified === true" class="w-4 h-4 shrink-0" aria-label="Profesional verificado" />
          <PremiumBadge v-if="professional.is_premium" label="PRO" sr-text="Profesional Premium" />
        </div>
        <p class="text-xs text-azul-medio truncate">
          {{ subtitle || professional.professional_title || 'Profesional' }}
        </p>
        <div class="flex items-center gap-1.5 text-xs mt-0.5">
          <span class="text-amarillo">★</span>
          <span class="font-medium text-dark">{{ Number(professional.rating_avg ?? 0).toFixed(1) }}</span>
          <span class="text-azul-medio/60">({{ professional.rating_count ?? 0 }})</span>
          <template v-if="distanceKm != null">
            <span class="text-azul-medio/40">·</span>
            <span class="text-azul-medio">a {{ distanceKm < 1 ? '<1' : distanceKm.toFixed(1) }} km</span>
          </template>
        </div>
      </div>

      <svg v-if="!showFavorite" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-azul-medio/40 shrink-0" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
    </button>

    <FavoriteButton v-if="showFavorite" :professional-id="professional.id" />
  </div>
</template>
