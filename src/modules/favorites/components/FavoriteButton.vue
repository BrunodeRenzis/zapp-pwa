<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useFavoritesStore } from '@/modules/favorites/store/favorites.store'
import { useToast } from '@/shared/composables/useToast'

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
    toast.success(added ? 'Guardado en favoritos ♥' : 'Quitado de favoritos')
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
    <svg
      width="22" height="22" viewBox="0 0 24 24"
      :fill="active ? 'currentColor' : 'none'"
      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
    <span v-if="name">{{ active ? `${name} está en tus favoritos` : `Guardar a ${name} en favoritos` }}</span>
  </button>
</template>
