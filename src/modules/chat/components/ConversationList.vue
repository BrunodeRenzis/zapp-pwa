<script setup lang="ts">
import type { Conversation } from '@/types/database'
import { timeAgo } from '@/shared/utils/formatters'

const props = defineProps<{
  conversations: Conversation[]
  selectedId?: string
  userId: string
}>()

defineEmits<{ select: [conv: Conversation] }>()

function otherParty(conv: Conversation) {
  return conv.client_id === props.userId ? (conv as any).professional : (conv as any).client
}
</script>

<template>
  <div class="flex flex-col divide-y divide-azul-gris/10">
    <div v-if="!conversations.length" class="py-12 text-center text-azul-gris/60 text-sm">
      No tenés conversaciones todavía
    </div>
    <button
      v-for="conv in conversations"
      :key="conv.id"
      :class="[
        'flex items-center gap-3 px-4 py-3.5 text-left transition-colors w-full',
        selectedId === conv.id ? 'bg-amarillo/10' : 'hover:bg-crema-dark'
      ]"
      @click="$emit('select', conv)"
    >
      <div class="w-11 h-11 rounded-full bg-terracota/15 flex items-center justify-center font-bold text-terracota text-base shrink-0">
        {{ otherParty(conv)?.full_name?.charAt(0) ?? '?' }}
      </div>
      <div class="flex-1 min-w-0">
        <p class="font-semibold text-dark text-sm truncate">{{ otherParty(conv)?.full_name }}</p>
        <p class="text-xs text-azul-gris truncate">{{ (conv as any).job?.title }}</p>
      </div>
      <span class="text-xs text-azul-gris/50 shrink-0">{{ timeAgo(conv.created_at) }}</span>
    </button>
  </div>
</template>
