<script setup lang="ts">
import type { Message } from '@/types/database'
import { formatHour } from '@/shared/utils/formatters'
import AppIcon from '@/shared/components/AppIcon.vue'

// Burbuja de un mensaje: los míos en el azul primario, los de la otra persona
// en blanco con borde. En los míos, una tilde = enviado, dos = leído.
defineProps<{ message: Message; mine: boolean }>()
</script>

<template>
  <div :class="['flex', mine ? 'justify-end' : 'justify-start']">
    <div
      :class="[
        'max-w-[78%] px-3.5 py-2 rounded-2xl',
        mine
          ? 'bg-azul-acero text-white rounded-br-md'
          : 'bg-white border border-azul-medio/20 text-dark rounded-bl-md'
      ]"
    >
      <p class="text-sm leading-relaxed whitespace-pre-wrap break-words">{{ message.body }}</p>
      <p :class="['text-[11px] mt-0.5 flex items-center justify-end gap-1', mine ? 'text-white/75' : 'text-azul-medio']">
        {{ formatHour(message.created_at) }}
        <template v-if="mine">
          <AppIcon :name="message.is_read ? 'checks' : 'check'" :size="14" :class="message.is_read ? 'text-amarillo' : ''" />
          <span class="sr-only">{{ message.is_read ? 'Leído' : 'Enviado' }}</span>
        </template>
      </p>
    </div>
  </div>
</template>
