<script setup lang="ts">
import { computed } from 'vue'
import type { ProfessionalSummary } from '@/modules/favorites/services/favorites'
import FavoriteButton from '@/modules/favorites/components/FavoriteButton.vue'
import PremiumBadge from '@/shared/components/PremiumBadge.vue'
import CategoryIcon from '@/shared/components/CategoryIcon.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import VerifiedIcon from '@/assets/icons/VerifiedIcon.vue'

// Tarjeta de un profesional (Buscar y Favoritos), con el mismo formato que las
// tarjetas de trabajos: quién es, qué hace (rubros) y dónde está. Toda la
// tarjeta lleva al perfil; el ♥ va por encima (un botón dentro de un enlace
// es HTML inválido).
const props = withDefaults(defineProps<{
  professional: ProfessionalSummary
  distanceKm?: number | null
  showFavorite?: boolean
  // h2 en los resultados de Buscar (van directo bajo el h1); h3 en Favoritos (dentro de secciones)
  headingTag?: 'h2' | 'h3'
}>(), { distanceKm: null, showFavorite: true, headingTag: 'h3' })

const MAX_RUBROS = 3

const rubros = computed(() =>
  (props.professional.services ?? []).map(s => s.category?.name).filter(Boolean) as string[]
)

const location = computed(() => {
  const parts: string[] = []
  if (props.professional.city) parts.push(props.professional.city)
  if (props.distanceKm != null) {
    parts.push(`a ${props.distanceKm < 1 ? 'menos de 1' : props.distanceKm.toFixed(1).replace('.', ',')} km`)
  }
  return parts.join(' · ')
})
</script>

<template>
  <article class="relative bg-white rounded-xl shadow-sm border border-azul-gris/10 p-4 flex flex-col gap-3 transition-colors hover:border-azul-acero/30">
    <!-- Enlace que cubre toda la tarjeta (el ♥ va por encima, z-10) -->
    <RouterLink
      :to="`/client/professionals/${professional.id}`"
      class="absolute inset-0 rounded-xl"
      :aria-label="`Ver el perfil de ${professional.full_name}`"
    />

    <!-- Quién es -->
    <div class="flex items-start gap-3">
      <div class="w-12 h-12 rounded-full bg-terracota/15 text-terracota flex items-center justify-center text-base font-bold overflow-hidden shrink-0">
        <img v-if="professional.avatar_url" :src="professional.avatar_url" class="w-full h-full object-cover" alt="" />
        <template v-else>{{ professional.full_name?.charAt(0)?.toUpperCase() }}</template>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-1.5 min-w-0">
          <component :is="headingTag" class="text-[15px] font-bold text-dark leading-snug truncate">{{ professional.full_name }}</component>
          <VerifiedIcon v-if="professional.is_verified === true" class="w-4 h-4 shrink-0 text-azul-acero" aria-label="Profesional verificado" />
          <PremiumBadge v-if="professional.is_premium" label="PRO" sr-text="Profesional Premium" />
        </div>
        <p v-if="professional.professional_title" class="text-xs text-azul-medio truncate">
          {{ professional.professional_title }}
        </p>
        <p v-if="professional.rating_count" class="flex items-center gap-1 text-xs mt-0.5">
          <AppIcon name="star" :size="12" filled class="inline-block text-amarillo" />
          <span class="font-semibold text-dark">{{ Number(professional.rating_avg ?? 0).toFixed(1) }}</span>
          <span class="text-azul-medio">· {{ professional.rating_count }} reseña{{ professional.rating_count === 1 ? '' : 's' }}</span>
        </p>
        <p v-else class="text-xs text-azul-medio mt-0.5">Sin reseñas todavía</p>
      </div>
      <FavoriteButton
        v-if="showFavorite"
        :professional-id="professional.id"
        class="relative z-10 -mt-2 -mr-2"
      />
    </div>

    <!-- Qué hace -->
    <div v-if="rubros.length" class="flex flex-wrap gap-1.5">
      <span
        v-for="rubro in rubros.slice(0, MAX_RUBROS)"
        :key="rubro"
        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-azul-acero/10 text-azul-acero text-[11px] font-semibold"
      >
        <CategoryIcon :name="rubro" :size="13" />
        {{ rubro }}
      </span>
      <span
        v-if="rubros.length > MAX_RUBROS"
        class="inline-flex items-center px-2.5 py-1 rounded-full bg-azul-medio/10 text-azul-medio text-[11px] font-semibold"
      >
        +{{ rubros.length - MAX_RUBROS }}
      </span>
    </div>

    <!-- Dónde está -->
    <div class="flex items-center gap-3 pt-3 border-t border-azul-gris/10 text-xs">
      <span v-if="location" class="flex-1 min-w-0 inline-flex items-center gap-1 text-azul-medio truncate">
        <AppIcon name="map-pin" :size="13" class="shrink-0" />
        <span class="truncate">{{ location }}</span>
      </span>
      <span class="ml-auto shrink-0 inline-flex items-center gap-0.5 font-semibold text-azul-acero">
        Ver perfil
        <AppIcon name="chevron-right" :size="14" />
      </span>
    </div>
  </article>
</template>
