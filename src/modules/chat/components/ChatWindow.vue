<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import type { Conversation, Message } from '@/types/database'
import MessageBubble from './MessageBubble.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const props = defineProps<{
  conversation: Conversation
  messages: Message[]
  loading: boolean
  userId: string
}>()

const emit = defineEmits<{ send: [body: string] }>()

const input = ref('')
const messagesEnd = ref<HTMLDivElement | null>(null)

watch(() => props.messages.length, async () => {
  await nextTick()
  messagesEnd.value?.scrollIntoView({ behavior: 'smooth' })
})

function send() {
  const body = input.value.trim()
  if (!body) return
  emit('send', body)
  input.value = ''
}

function otherParty() {
  return props.conversation.client_id === props.userId
    ? (props.conversation as any).professional
    : (props.conversation as any).client
}
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- Header -->
    <div class="px-4 py-3 border-b border-azul-gris/10 bg-white shrink-0">
      <p class="font-semibold text-dark text-sm">{{ otherParty()?.full_name }}</p>
      <p class="text-xs text-azul-gris">{{ (conversation as any).job?.title }}</p>
    </div>

    <!-- Messages -->
    <div class="flex-1 overflow-y-auto p-4 bg-crema">
      <AppSpinner v-if="loading" class="py-8" />
      <template v-else>
        <MessageBubble
          v-for="msg in messages"
          :key="msg.id"
          :message="msg"
          :user-id="userId"
        />
        <div ref="messagesEnd" />
      </template>
    </div>

    <!-- Input -->
    <div class="px-3 py-3 bg-white border-t border-azul-gris/10 shrink-0">
      <div class="flex items-end gap-2">
        <textarea
          v-model="input"
          rows="1"
          placeholder="Escribí un mensaje..."
          class="flex-1 rounded-xl border border-azul-gris/25 bg-crema px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none max-h-24"
          @keydown.enter.exact.prevent="send"
        />
        <button
          :disabled="!input.trim()"
          class="w-10 h-10 rounded-full bg-azul-acero text-white flex items-center justify-center shrink-0 disabled:opacity-40 transition-opacity active:scale-95"
          @click="send"
        >
          ➤
        </button>
      </div>
    </div>
  </div>
</template>
