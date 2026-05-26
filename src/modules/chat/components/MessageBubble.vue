<script setup lang="ts">
import type { Message } from '@/types/database'
import { timeAgo } from '@/shared/utils/formatters'

const props = defineProps<{ message: Message; userId: string }>()
const isMine = () => props.message.sender_id === props.userId
</script>

<template>
  <div :class="['flex mb-2', isMine() ? 'justify-end' : 'justify-start']">
    <div :class="[
      'max-w-[75%] px-3.5 py-2.5 rounded-2xl shadow-sm',
      isMine()
        ? 'bg-azul-acero text-white rounded-br-sm'
        : 'bg-white text-dark rounded-bl-sm border border-azul-gris/10'
    ]">
      <p class="text-sm leading-snug whitespace-pre-wrap">{{ message.body }}</p>
      <p :class="['text-[10px] mt-1', isMine() ? 'text-white/60 text-right' : 'text-azul-gris/50']">
        {{ timeAgo(message.created_at) }}
      </p>
    </div>
  </div>
</template>
