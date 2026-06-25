<script setup lang="ts">
import type { Message } from '@/types/database'
import { formatHour } from '@/shared/utils/formatters'

const props = defineProps<{ message: Message; userId: string }>()
const isMine = () => props.message.sender_id === props.userId
</script>

<template>
  <div :class="['flex mb-3', isMine() ? 'justify-end' : 'justify-start']">
    <div :class="[
      'max-w-[78%] px-4 py-3 rounded-2xl',
      isMine()
        ? 'bg-azul-acero text-white rounded-br-md'
        : 'bg-[#e7e6ee] text-dark rounded-bl-md'
    ]">
      <p class="text-sm leading-relaxed whitespace-pre-wrap">{{ message.body }}</p>
      <p :class="['text-[11px] mt-1.5', isMine() ? 'text-white/70 text-right' : 'text-azul-medio/70']">
        {{ formatHour(message.created_at) }}
      </p>
    </div>
  </div>
</template>
