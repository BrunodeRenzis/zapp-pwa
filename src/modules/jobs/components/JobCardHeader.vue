<script setup lang="ts">
import { computed } from 'vue'
import { urgencyLabel, urgencyTextColor } from '@/shared/utils/formatters'
import { TONE_SOFT, type Tone } from '@/shared/utils/tones'
import CategoryIcon from '@/shared/components/CategoryIcon.vue'

// Cabecera de un trabajo: ícono del rubro, título, una línea de datos y UNA
// etiqueta de estado. La usan las tarjetas de las listas y los detalles.
const props = withDefaults(defineProps<{
  title: string
  categoryName?: string | null
  meta?: (string | null | undefined | false)[]
  // Se muestra mientras el trabajo busca profesional; después ya no importa
  urgency?: string | null
  statusLabel: string
  statusTone: Tone
  // Título más grande (detalle) y etiqueta del encabezado para accesibilidad
  large?: boolean
  headingTag?: 'h1' | 'h2' | 'h3'
}>(), {
  meta: () => [],
  headingTag: 'h3'
})

const metaText = computed(() => props.meta.filter(Boolean).join(' · '))
</script>

<template>
  <div class="flex items-start gap-3">
    <span
      class="rounded-lg bg-azul-acero/10 text-azul-acero flex items-center justify-center shrink-0"
      :class="large ? 'w-11 h-11' : 'w-10 h-10'"
    >
      <CategoryIcon :name="categoryName" :size="large ? 22 : 20" />
    </span>
    <div class="flex-1 min-w-0">
      <component
        :is="headingTag"
        class="font-bold text-dark leading-snug break-words"
        :class="large ? 'text-lg' : 'text-[15px] line-clamp-2'"
      >
        {{ title }}
      </component>
      <p class="text-xs text-azul-medio mt-0.5">
        {{ metaText }}
        <template v-if="urgency">
          <template v-if="metaText"> · </template>
          <span class="font-semibold" :class="urgencyTextColor(urgency)">{{ urgencyLabel(urgency) }}</span>
        </template>
      </p>
    </div>
    <span class="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" :class="TONE_SOFT[statusTone]">
      {{ statusLabel }}
    </span>
  </div>
</template>
