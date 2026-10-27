<script setup lang="ts">
import AppEmptyState from '@/shared/components/AppEmptyState.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, computed, onMounted, watch } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useFavoritesStore } from '@/modules/favorites/store/favorites.store'
import { useToast } from '@/shared/composables/useToast'
import {
  fetchFavoriteProfessionals,
  fetchWorkedWithProfessionals,
  type ProfessionalSummary
} from '@/modules/favorites/services/favorites'
import ProfessionalListCard from '@/modules/profiles/components/ProfessionalListCard.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

// Pestaña "Favoritos" de Buscar: los guardados y, abajo, profesionales con los
// que el cliente ya trabajó y todavía no guardó.
const auth = useAuthStore()
const favorites = useFavoritesStore()
const toast = useToast()

const loading = ref(true)
const saved = ref<ProfessionalSummary[]>([])
const workedWith = ref<ProfessionalSummary[]>([])

// Los que se quitan con el ♥ siguen en la lista hasta salir de la pantalla,
// así se puede deshacer tocándolo de nuevo.
const isShown = (id: string) => saved.value.some(p => p.id === id)
const suggestions = computed(() =>
  workedWith.value.filter(p => !favorites.isFavorite(p.id) && !isShown(p.id))
)

// Si se guarda uno de "Trabajaste con", pasa arriba a la lista de favoritos
watch(() => favorites.ids, (ids) => {
  const moved = workedWith.value.filter(p => ids.has(p.id) && !isShown(p.id))
  if (moved.length) saved.value = [...moved, ...saved.value]
})

onMounted(async () => {
  if (!auth.user?.id) return
  try {
    const [favs, worked] = await Promise.all([
      fetchFavoriteProfessionals(auth.user.id),
      fetchWorkedWithProfessionals(auth.user.id),
      favorites.load(true)
    ])
    saved.value = favs
    workedWith.value = worked
  } catch {
    toast.error('No pudimos cargar tus favoritos.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <AppSpinner v-if="loading" class="py-16" />

  <AppEmptyState v-else-if="!saved.length && !suggestions.length" icon="heart" title="Todavía no guardaste profesionales">
    <template #text>
      Tocá el <AppIcon name="heart" :size="14" class="inline-block align-[-2px]" /> en su perfil o en la búsqueda para tenerlos a mano y pedirles presupuesto directo.
    </template>
  </AppEmptyState>

  <div v-else class="flex flex-col gap-6">
    <section v-if="saved.length">
      <h2 class="text-base font-bold text-terracota mb-2">
        <AppIcon name="heart" :size="15" filled class="inline-block align-[-2px]" /> Tus favoritos · {{ saved.length }}
      </h2>
      <div class="flex flex-col gap-3">
        <ProfessionalListCard v-for="p in saved" :key="p.id" :professional="p" />
      </div>
    </section>

    <section v-if="suggestions.length">
      <h2 class="text-base font-bold text-azul-acero mb-1">Trabajaste con</h2>
      <p class="text-xs text-azul-medio/80 mb-2">Guardalos para encontrarlos rápido la próxima vez.</p>
      <div class="flex flex-col gap-3">
        <ProfessionalListCard v-for="p in suggestions" :key="p.id" :professional="p" />
      </div>
    </section>
  </div>
</template>
