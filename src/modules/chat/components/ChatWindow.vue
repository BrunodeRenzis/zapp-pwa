<script setup lang="ts">
import { ref, watch, nextTick, computed } from 'vue'
import type { Conversation, Message } from '@/types/database'
import { formatCurrency } from '@/shared/utils/formatters'
import MessageBubble from './MessageBubble.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const props = defineProps<{
  conversation: Conversation
  messages: Message[]
  loading: boolean
  userId: string
  agreedAmount?: number | null
}>()

const emit = defineEmits<{ send: [body: string]; back: []; continue: [] }>()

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

const other = computed(() => {
  return props.conversation.client_id === props.userId
    ? (props.conversation as any).professional
    : (props.conversation as any).client
})

const subtitle = computed(() => {
  const title = other.value?.professional_title
  return title ? `${title} · En línea` : 'En línea'
})
</script>

<template>
  <div class="flex flex-col h-full bg-crema">
    <!-- Header navy -->
    <div class="flex items-center gap-3 px-4 py-3 bg-azul-acero shrink-0">
      <button class="text-amarillo shrink-0 active:scale-90 transition-transform" @click="emit('back')">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
      </button>
      <div class="w-10 h-10 rounded-full bg-terracota flex items-center justify-center shrink-0 overflow-hidden">
        <img v-if="other?.avatar_url" :src="other.avatar_url" class="w-full h-full object-cover" alt="" />
        <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
        </svg>
      </div>
      <div class="min-w-0">
        <p class="font-semibold text-white text-[15px] leading-tight truncate">{{ other?.full_name }}</p>
        <p class="text-xs text-white/75 leading-tight truncate">{{ subtitle }}</p>
      </div>
    </div>

    <!-- Banner presupuesto acordado -->
    <div
      v-if="agreedAmount"
      class="flex items-center gap-3 mx-4 mt-4 px-4 py-3 rounded-xl bg-terracota text-white shadow-[0_1px_3px_rgba(30,42,53,0.12)]"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4 12 14.01l-3-3" />
      </svg>
      <p class="flex-1 text-sm font-medium leading-tight">
        Presupuesto final acordado: <span class="font-bold">{{ formatCurrency(agreedAmount) }}</span>
      </p>
      <button
        class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-azul-acero hover:bg-azul-acero-dark text-white text-sm font-semibold shrink-0 active:scale-95 transition-all"
        @click="emit('continue')"
      >
        Ver detalles
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
      </button>
    </div>

    <!-- Mensajes -->
    <div class="flex-1 overflow-y-auto px-4 py-4">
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
    <div class="px-4 py-3 bg-crema shrink-0">
      <div class="flex items-center gap-2 bg-white rounded-full border border-azul-medio/20 pl-4 pr-1.5 py-1.5 shadow-[0_1px_3px_rgba(30,42,53,0.06)]">
        <textarea
          v-model="input"
          rows="1"
          placeholder="Escriba un mensaje.."
          class="flex-1 bg-transparent text-sm text-dark placeholder:text-azul-medio/50 focus:outline-none resize-none max-h-24 py-1.5 border-0 focus:ring-0"
          @keydown.enter.exact.prevent="send"
        />
        <button
          :disabled="!input.trim()"
          class="w-9 h-9 rounded-full bg-azul-acero text-white flex items-center justify-center shrink-0 disabled:opacity-40 transition-opacity active:scale-95"
          @click="send"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>
