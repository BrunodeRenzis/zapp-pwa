<script setup lang="ts">
import { ref, useId } from 'vue'
import { useDialogA11y } from '@/shared/composables/useDialogA11y'
import AppIcon from '@/shared/components/AppIcon.vue'

export type QuoteSort = 'relevancia' | 'precio' | 'distancia' | 'rating'

const props = defineProps<{ initial: QuoteSort }>()
const emit = defineEmits<{ close: []; apply: [sort: QuoteSort] }>()
const titleId = useId()
const dialog = ref<HTMLElement>()
useDialogA11y(dialog, () => emit('close'))

const sort = ref<QuoteSort>(props.initial)

const opts: { value: QuoteSort; label: string; hint: string }[] = [
  { value: 'relevancia', label: 'Relevancia', hint: 'Puntuación y cantidad de reseñas, con un plus para los destacados (Premium)' },
  { value: 'precio', label: 'Menor precio', hint: 'Del más barato al más caro' },
  { value: 'distancia', label: 'Más cercanos', hint: 'Por distancia a tu ubicación' },
  { value: 'rating', label: 'Mejor puntuados', hint: 'Por calificación y cantidad de reseñas' }
]
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" @click.self="emit('close')">
      <div ref="dialog" role="dialog" aria-modal="true" :aria-labelledby="titleId" class="w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-8">
        <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" aria-hidden="true" />
        <div class="flex items-center justify-between mb-4">
          <h2 :id="titleId" class="text-lg font-bold text-dark">Ordenar por</h2>
          <button type="button" class="text-terracota" aria-label="Cerrar" @click="emit('close')">
            <AppIcon name="x" :size="22" />
          </button>
        </div>

        <div class="flex flex-col gap-2 mb-5" role="radiogroup" :aria-labelledby="titleId">
          <button
            v-for="o in opts"
            :key="o.value"
            type="button"
            role="radio"
            :aria-checked="sort === o.value"
            class="flex items-center justify-between px-3.5 py-3 rounded-xl border text-left transition-colors"
            :class="sort === o.value ? 'border-azul-acero bg-azul-acero/5' : 'border-azul-medio/20'"
            @click="sort = o.value"
          >
            <span class="block">
              <span class="block text-sm font-semibold text-dark">{{ o.label }}</span>
              <span class="block text-xs text-azul-medio">{{ o.hint }}</span>
            </span>
            <span class="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center" :class="sort === o.value ? 'border-azul-acero' : 'border-azul-medio/30'">
              <span v-if="sort === o.value" class="w-2 h-2 rounded-full bg-azul-acero" />
            </span>
          </button>
        </div>

        <button
          class="w-full bg-azul-acero hover:bg-azul-acero-dark text-white font-semibold py-3 rounded-button transition-colors active:scale-[0.99]"
          @click="emit('apply', sort)"
        >
          Aplicar
        </button>
      </div>
    </div>
  </Teleport>
</template>
