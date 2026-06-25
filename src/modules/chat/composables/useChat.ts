import { ref, onUnmounted } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Conversation, Message } from '@/types/database'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RealtimeChannel = any

export function useChat(userId: string) {
  const conversations = ref<Conversation[]>([])
  const messages = ref<Message[]>([])
  const loadingConvs = ref(false)
  const loadingMsgs = ref(false)
  let channel: RealtimeChannel | null = null

  async function fetchConversations() {
    loadingConvs.value = true
    try {
      const { data, error } = await supabase
        .from('conversations')
        .select(`
        *,
        job:jobs(id, title, category:service_categories(name)),
        client:profiles!conversations_client_id_fkey(id, full_name, avatar_url),
        professional:profiles!conversations_professional_id_fkey(id, full_name, avatar_url, professional_title)
      `)
        .or(`client_id.eq.${userId},professional_id.eq.${userId}`)
        .order('created_at', { ascending: false })
      if (error) throw error
      conversations.value = (data as Conversation[]) ?? []
    } catch (err) {
      console.error('Error cargando conversaciones:', err)
      conversations.value = []
    } finally {
      loadingConvs.value = false
    }
  }

  async function fetchMessages(conversationId: string) {
    loadingMsgs.value = true
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
      if (error) throw error
      messages.value = (data as Message[]) ?? []
    } catch (err) {
      console.error('Error cargando mensajes:', err)
      messages.value = []
    } finally {
      loadingMsgs.value = false
    }

    // Marcar como leídos (no afecta el spinner; si falla, solo lo registramos)
    try {
      await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_id', conversationId)
        .neq('sender_id', userId)
    } catch (err) {
      console.error('Error marcando mensajes como leídos:', err)
    }
  }

  function subscribeToMessages(conversationId: string) {
    unsubscribe()
    channel = supabase
      .channel(`conv:${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          messages.value.push(payload.new as Message)
          if ((payload.new as Message).sender_id !== userId) {
            supabase.from('messages').update({ is_read: true }).eq('id', (payload.new as Message).id)
          }
        }
      )
      .subscribe()
  }

  function unsubscribe() {
    if (channel) { supabase.removeChannel(channel); channel = null }
  }

  async function sendMessage(conversationId: string, body: string) {
    const { error } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: userId,
      body: body.trim()
    })
    if (error) throw new Error(error.message)
  }

  onUnmounted(unsubscribe)

  return { conversations, messages, loadingConvs, loadingMsgs, fetchConversations, fetchMessages, subscribeToMessages, unsubscribe, sendMessage }
}
