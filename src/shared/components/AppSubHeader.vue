<script setup lang="ts">
import { useRouter, type RouteLocationRaw } from 'vue-router'
import AppIcon from '@/shared/components/AppIcon.vue'

// Barra "Volver" + título de las pantallas de una tarea (publicar, pagar,
// finalizar, calificar...). Van dentro del layout, así que la barra de abajo
// sigue disponible. Si no hay a dónde volver en el historial (se llegó por un
// link o desde MercadoPago), "Volver" lleva a `fallback` en vez de no hacer nada.
// El slot `action` va a la derecha (ej. el ♥ de favoritos en el perfil público).
// titleTag: el título es el h1 de la pantalla, salvo que el contenido ya tenga uno
// propio (el nombre del trabajo o del profesional): ahí va "p" para no repetir h1.
const props = withDefaults(defineProps<{ title: string; fallback: RouteLocationRaw; titleTag?: 'h1' | 'p' }>(), {
  titleTag: 'h1'
})
const router = useRouter()

function back() {
  if (window.history.state?.back) router.back()
  else router.replace(props.fallback)
}
</script>

<template>
  <div class="relative bg-white border-b border-azul-medio/15 px-4 py-2.5 flex items-center shrink-0">
    <button
      type="button"
      class="relative z-10 inline-flex items-center gap-1 bg-terracota hover:bg-terracota-dark text-white text-xs font-semibold px-2.5 py-1.5 rounded-button active:scale-95 transition-all"
      @click="back"
    >
      <AppIcon name="arrow-left" :size="14" />
      Volver
    </button>
    <component
      :is="titleTag"
      class="absolute inset-x-0 px-24 text-center text-base font-bold text-dark truncate pointer-events-none"
      :class="{ 'font-display': titleTag === 'p' }"
    >
      {{ title }}
    </component>
    <div v-if="$slots.action" class="relative z-10 ml-auto -my-1.5 -mr-2">
      <slot name="action" />
    </div>
  </div>
</template>
