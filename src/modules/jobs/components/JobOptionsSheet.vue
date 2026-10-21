<script setup lang="ts">
import { useId } from 'vue'
import type { IconName } from '@/shared/utils/icons'
import AppIcon from '@/shared/components/AppIcon.vue'

// Menú "Más opciones" de un trabajo (se abre desde abajo). Junta las acciones
// secundarias o delicadas (denunciar, cancelar) para que no compitan con la
// acción principal ni se toquen por error.
interface JobOption {
  label: string
  icon: IconName
  tone: 'terracota' | 'rojo'
  onSelect: () => void
}

defineProps<{ title: string; options: JobOption[] }>()

const open = defineModel<boolean>('open', { default: false })
const titleId = useId()

const TONES = {
  terracota: 'text-terracota hover:bg-terracota/5',
  rojo: 'text-red-600 hover:bg-red-50'
}

function choose(option: JobOption) {
  open.value = false
  option.onSelect()
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm"
      @click.self="open = false"
    >
      <div class="w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-8" role="dialog" aria-modal="true" :aria-labelledby="titleId">
        <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" />
        <h2 :id="titleId" class="text-base font-bold text-dark truncate">{{ title }}</h2>
        <p class="text-xs text-azul-medio mt-0.5 mb-4">¿Qué querés hacer con este trabajo?</p>
        <div class="border border-azul-medio/15 rounded-xl overflow-hidden divide-y divide-azul-medio/15">
          <button
            v-for="option in options"
            :key="option.label"
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold text-left"
            :class="TONES[option.tone]"
            @click="choose(option)"
          >
            <AppIcon :name="option.icon" :size="18" />
            {{ option.label }}
          </button>
        </div>
        <button type="button" class="w-full text-center text-sm text-azul-medio mt-3 py-2" @click="open = false">
          Cerrar
        </button>
      </div>
    </div>
  </Teleport>
</template>
