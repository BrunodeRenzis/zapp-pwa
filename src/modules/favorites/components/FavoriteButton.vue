<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useFavoritesStore } from '@/modules/favorites/store/favorites.store'
import { useToast } from '@/shared/composables/useToast'
import AppIcon from '@/shared/components/AppIcon.vue'

// ♥ para guardar o quitar un profesional de favoritos.
// Con `name` muestra texto ("Guardar a Juan en favoritos"); sin él, solo el ícono.
const props = defineProps<{ professionalId: string; name?: string }>()

const favorites = useFavoritesStore()
const toast = useToast()
const busy = ref(false)

const active = computed(() => favorites.isFavorite(props.professionalId))
const actionLabel = computed(() => active.value ? 'Quitar de favoritos' : 'Agregar a favoritos')

onMounted(() => favorites.load())

async function onClick() {
  if (busy.value) return
  busy.value = true
  try {
    const added = await favorites.toggle(props.professionalId)
    toast.success(added ? 'Guardado en favoritos' : 'Quitado de favoritos')
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'No pudimos actualizar tus favoritos.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button
    type="button"
    :aria-pressed="active"
    :aria-label="name ? undefined : actionLabel"
    :title="actionLabel"
    :disabled="busy"
    class="inline-flex items-center justify-center gap-2 shrink-0 transition-all active:scale-90 disabled:opacity-60"
    :class="name
      ? 'px-3.5 py-2 rounded-button border text-sm font-semibold ' + (active ? 'border-terracota/40 bg-terracota/10 text-terracota' : 'border-azul-medio/25 text-dark hover:bg-crema')
      : 'w-10 h-10 rounded-button hover:bg-terracota/10 ' + (active ? 'text-terracota' : 'text-azul-medio/60')"
    @click.stop="onClick"
  >
    <AppIcon name="heart" :size="22" :filled="active" />
    <span v-if="name">{{ active ? `${name} está en tus favoritos` : `Guardar a ${name} en favoritos` }}</span>
  </button>
</template>
