<script setup lang="ts">
// Selector de pocas opciones (2 o 3) que ocupa el ancho disponible y nunca hay
// que deslizar ("Activos 3 | Historial 2"). v-model = valor elegido.
interface Segment {
  value: string
  label: string
  count?: number
}

defineProps<{ options: Segment[]; label: string }>()

const model = defineModel<string>({ required: true })
</script>

<template>
  <div class="flex p-1 rounded-button bg-white border border-azul-medio/25" role="group" :aria-label="label">
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      class="flex-1 min-w-0 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-button text-[13px] font-semibold transition-colors"
      :class="model === opt.value ? 'bg-azul-acero text-white' : 'text-dark hover:bg-azul-acero/5'"
      :aria-pressed="model === opt.value"
      @click="model = opt.value"
    >
      <span class="truncate">{{ opt.label }}</span>
      <span
        v-if="opt.count != null"
        class="shrink-0 text-xs font-bold"
        :class="model === opt.value ? 'text-white/80' : 'text-azul-medio'"
      >
        {{ opt.count }}
      </span>
    </button>
  </div>
</template>
