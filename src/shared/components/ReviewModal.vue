<script setup lang="ts">
import AppIcon from '@/shared/components/AppIcon.vue'
import { ref, useId } from 'vue'
import { useDialogA11y } from '@/shared/composables/useDialogA11y'
import StarRating from './StarRating.vue'
import AppButton from './AppButton.vue'
import { LIMITS } from '@/shared/utils/validation'

defineProps<{
  professionalName: string
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: [payload: { rating: number; comment: string }]
  skip: []
}>()

const rating = ref(0)
const titleId = useId()
const dialog = ref<HTMLElement>()
useDialogA11y(dialog, () => emit('skip'))
const comment = ref('')

function handleSubmit() {
  if (!rating.value) return
  emit('submit', { rating: rating.value, comment: comment.value.trim() })
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm">
    <div ref="dialog" role="dialog" aria-modal="true" :aria-labelledby="titleId" class="relative w-full max-w-md bg-white rounded-t-2xl px-5 pt-5 pb-10 animate-slide-up">
      <button type="button" class="absolute top-4 right-4 text-terracota" aria-label="Cerrar" @click="emit('skip')">
        <AppIcon name="x" :size="22" />
      </button>
      <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-5" />

      <h2 :id="titleId" class="text-lg font-bold text-dark text-center mb-1">¿Cómo fue el trabajo?</h2>
      <p class="text-sm text-azul-medio text-center mb-6">
        Calificá a <span class="font-semibold text-dark">{{ professionalName }}</span>
      </p>

      <div class="flex justify-center mb-6">
        <StarRating v-model="rating" size="lg" />
      </div>

      <textarea
        v-model="comment"
        rows="3"
        placeholder="Contá cómo fue la experiencia (opcional)..."
        aria-label="Comentario (opcional)"
        :maxlength="LIMITS.reviewComment"
        class="w-full rounded-xl border border-azul-medio/25 bg-crema px-4 py-3 text-sm text-dark placeholder:text-azul-medio/50 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none mb-4"
      />

      <AppButton
        full
        size="lg"
        :loading="loading"
        :disabled="!rating"
        @click="handleSubmit"
      >
        Enviar calificación
      </AppButton>

      <button
        type="button"
        class="w-full text-center text-sm text-azul-medio mt-3 py-2"
        @click="emit('skip')"
      >
        Ahora no
      </button>
    </div>
  </div>
</template>

<style scoped>
@keyframes slide-up {
  from { transform: translateY(100%); }
  to   { transform: translateY(0); }
}
.animate-slide-up { animation: slide-up 0.25s ease-out; }
</style>
