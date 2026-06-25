<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { useChat } from '@/modules/chat/composables/useChat'
import { supabase } from '@/lib/supabase'
import type { Conversation } from '@/types/database'
import ConversationList from '@/modules/chat/components/ConversationList.vue'
import ChatWindow from '@/modules/chat/components/ChatWindow.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const props = defineProps<{ conversationId?: string }>()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const userId = computed(() => auth.user!.id)
const { conversations, messages, loadingConvs, loadingMsgs, fetchConversations, fetchMessages, subscribeToMessages, sendMessage } = useChat(userId.value)

const selectedConv = ref<Conversation | null>(null)
const mobileShowChat = ref(false)
const agreedAmount = ref<number | null>(null)

onMounted(async () => {
  await fetchConversations()
  if (props.conversationId) {
    const found = conversations.value.find(c => c.id === props.conversationId)
    if (found) openConversation(found)
  }
})

watch(() => props.conversationId, (id) => {
  if (id) {
    const found = conversations.value.find(c => c.id === id)
    if (found) openConversation(found)
  }
})

function openConversation(conv: Conversation) {
  selectedConv.value = conv
  mobileShowChat.value = true
  fetchMessages(conv.id)
  subscribeToMessages(conv.id)
  fetchAgreedAmount(conv)
}

async function fetchAgreedAmount(conv: Conversation) {
  agreedAmount.value = null
  const jobId = (conv as any).job?.id
  if (!jobId) return
  const { data } = await supabase
    .from('job_quotes')
    .select('amount')
    .eq('job_id', jobId)
    .eq('professional_id', conv.professional_id)
    .eq('status', 'accepted')
    .maybeSingle()
  agreedAmount.value = (data as any)?.amount ?? null
}

function goToJob() {
  const jobId = (selectedConv.value as any)?.job?.id
  if (!jobId) return
  const isClient = selectedConv.value?.client_id === userId.value
  router.push(`${isClient ? '/client' : '/professional'}/jobs/${jobId}`)
}

async function handleSend(body: string) {
  if (!selectedConv.value) return
  try {
    await sendMessage(selectedConv.value.id, body)
  } catch (err: unknown) {
    toast.error(err instanceof Error ? err.message : 'Error al enviar')
  }
}
</script>

<template>
  <div class="flex h-[calc(100dvh-theme(spacing.32))]">
    <!-- Conversation list (always visible on md+, hidden on mobile when chat is open) -->
    <div
      :class="[
        'flex flex-col border-r border-azul-gris/10 bg-white',
        'w-full md:w-80 md:shrink-0',
        mobileShowChat ? 'hidden md:flex' : 'flex'
      ]"
    >
      <div class="px-4 py-3 border-b border-azul-gris/10">
        <h2 class="font-semibold text-dark">Conversaciones</h2>
      </div>
      <div class="flex-1 overflow-y-auto">
        <AppSpinner v-if="loadingConvs" class="py-8" />
        <ConversationList
          v-else
          :conversations="conversations"
          :selected-id="selectedConv?.id"
          :user-id="userId"
          @select="openConversation"
        />
      </div>
    </div>

    <!-- Chat window -->
    <div
      :class="[
        'flex-1 flex flex-col',
        !mobileShowChat ? 'hidden md:flex' : 'flex'
      ]"
    >
      <div v-if="!selectedConv" class="flex-1 flex items-center justify-center text-center p-8">
        <div>
          <span class="text-5xl block mb-3">💬</span>
          <p class="text-azul-gris text-sm">Seleccioná una conversación</p>
        </div>
      </div>
      <template v-else>
        <ChatWindow
          :conversation="selectedConv"
          :messages="messages"
          :loading="loadingMsgs"
          :user-id="userId"
          :agreed-amount="agreedAmount"
          @send="handleSend"
          @back="mobileShowChat = false"
          @continue="goToJob"
        />
      </template>
    </div>
  </div>
</template>
