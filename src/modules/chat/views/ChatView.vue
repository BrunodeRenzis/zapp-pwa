<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { useChat } from '@/modules/chat/composables/useChat'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'
import { isReadOnly } from '@/modules/chat/utils'
import { supabase } from '@/lib/supabase'
import type { Conversation } from '@/types/database'
import ConversationList from '@/modules/chat/components/ConversationList.vue'
import ChatWindow from '@/modules/chat/components/ChatWindow.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

// La conversación abierta vive en la URL (/chat/:conversationId): así el botón
// "atrás" del celular vuelve a la lista. Con ?job=<id> se abre la conversación
// de ese trabajo (lo usan los botones "Ir al chat").
const props = defineProps<{ conversationId?: string }>()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const toast = useToast()

const userId = computed(() => auth.user!.id)
const base = computed(() => (auth.isProfessional ? '/professional' : '/client'))
const {
  conversations, messages, loadingConvs, loadingMsgs,
  fetchConversations, fetchMessages, subscribeToMessages, unsubscribe, sendMessage
} = useChat(userId.value)

const selectedConv = computed<Conversation | null>(() =>
  conversations.value.find(c => c.id === props.conversationId) ?? null
)
const agreedAmount = ref<number | null>(null)

onMounted(async () => {
  await fetchConversations()
  const jobId = route.query.job as string | undefined
  if (jobId && !props.conversationId) {
    const conv = conversations.value.find(c => c.job_id === jobId)
    if (conv) router.replace(`${base.value}/chat/${conv.id}`)
  }
})

// Cada vez que cambia la conversación abierta: mensajes, tiempo real y monto
watch(() => selectedConv.value?.id, (id) => {
  if (!id || !selectedConv.value) { unsubscribe(); return }
  fetchMessages(id)
  subscribeToMessages(id)
  fetchAgreedAmount(selectedConv.value)
}, { immediate: true })

// Mensajes nuevos o leídos en cualquier conversación: la lista se actualiza sola
useLiveRefresh([{ table: 'messages' }], () => fetchConversations({ silent: true }))

function openConversation(conv: Conversation) {
  router.push(`${base.value}/chat/${conv.id}`)
}

function backToList() {
  router.push(`${base.value}/chat`)
}

async function fetchAgreedAmount(conv: Conversation) {
  agreedAmount.value = null
  if (!conv.job_id) return
  const { data } = await supabase
    .from('job_quotes')
    .select('amount')
    .eq('job_id', conv.job_id)
    .eq('professional_id', conv.professional_id)
    .eq('status', 'accepted')
    .maybeSingle()
  agreedAmount.value = (data as { amount: number } | null)?.amount ?? null
}

function goToJob() {
  if (selectedConv.value?.job_id) router.push(`${base.value}/jobs/${selectedConv.value.job_id}`)
}

async function handleSend(body: string) {
  if (!selectedConv.value) return
  if (isReadOnly(selectedConv.value)) {
    toast.error('Este trabajo fue cancelado: el chat queda solo para leer.')
    return
  }
  try {
    await sendMessage(selectedConv.value.id, body)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'No pudimos enviar el mensaje.')
  }
}
</script>

<template>
  <div class="absolute inset-0 flex bg-white">
    <!-- Lista de conversaciones (se oculta con una conversación abierta) -->
    <div v-if="!selectedConv" class="flex flex-col w-full">
      <div class="px-4 py-3 border-b border-azul-medio/15 shrink-0">
        <h1 class="text-base font-bold text-dark">Mensajes</h1>
      </div>
      <div class="flex-1 overflow-y-auto">
        <AppSpinner v-if="loadingConvs" class="py-8" />
        <ConversationList
          v-else
          :conversations="conversations"
          :user-id="userId"
          @select="openConversation"
        />
      </div>
    </div>

    <!-- Conversación abierta -->
    <div v-else class="flex-1 flex flex-col min-w-0">
      <ChatWindow
        :conversation="selectedConv"
        :messages="messages"
        :loading="loadingMsgs"
        :user-id="userId"
        :agreed-amount="agreedAmount"
        @send="handleSend"
        @back="backToList"
        @continue="goToJob"
      />
    </div>
  </div>
</template>
