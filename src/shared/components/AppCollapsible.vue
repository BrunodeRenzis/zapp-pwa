<script setup lang="ts">
import { useId } from 'vue'

// Tarjeta plegable: muestra solo el título y, al tocarla, despliega el contenido.
// v-model:open permite abrirla o cerrarla desde afuera (ej. cerrar al guardar).
// Slot opcional `icon`: ícono a la izquierda, con el mismo formato que AppMenuRow.
defineProps<{
  title: string
  subtitle?: string
}>()

const open = defineModel<boolean>('open', { default: false })
const contentId = useId()
</script>

<template>
  <div class="bg-white rounded-xl shadow-sm border border-azul-gris/10">
    <button
      type="button"
      class="w-full flex items-center gap-3 px-4 py-3 text-left"
      :aria-expanded="open"
      :aria-controls="contentId"
      @click="open = !open"
    >
      <span v-if="$slots.icon" class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-azul-acero/10 text-azul-acero">
        <slot name="icon" />
      </span>
      <span class="block flex-1 min-w-0">
        <span class="block text-sm font-semibold text-dark">{{ title }}</span>
        <span v-if="subtitle" class="block text-xs text-azul-medio mt-0.5">{{ subtitle }}</span>
      </span>
      <svg
        aria-hidden="true"
        width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
        class="shrink-0 text-azul-medio transition-transform duration-200"
        :class="open ? 'rotate-180' : ''"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>

    <!-- grid-rows 0fr → 1fr: se despliega con animación sin calcular alturas.
         inert: plegado, su contenido no se puede enfocar con el teclado. -->
    <div
      :id="contentId"
      class="grid transition-[grid-template-rows] duration-200 ease-out"
      :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
      :inert="!open"
    >
      <div class="overflow-hidden">
        <div class="p-4 border-t border-azul-gris/10">
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
