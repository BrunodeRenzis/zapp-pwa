import { ref, onUnmounted } from 'vue'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Conversation, Message } from '@/types/database'

export function useChat(userId: string) {
  const conversations = ref<Conversation[]>([])
  const messages = ref<Message[]>([])
  const loadingConvs = ref(false)
  const loadingMsgs = ref(false)
  let channel: RealtimeChannel | null = null

  // Conversaciones con su último mensaje y cuántos no leí, ordenadas por la
  // actividad más reciente. silent: recarga sin spinner (tiempo real).
  async function fetchConversations({ silent = false }: { silent?: boolean } = {}) {
    if (!silent) loadingConvs.value = true
    try {
      const { data, error } = await supabase
        .from('conversations')
        .select(`
        *,
        job:jobs(id, title, status, category:service_categories(name)),
        client:profiles!conversations_client_id_fkey(id, full_name, avatar_url),
        professional:profiles!conversations_professional_id_fkey(id, full_name, avatar_url, professional_title)
      `)
        .or(`client_id.eq.${userId},professional_id.eq.${userId}`)
      if (error) throw error
      const convs = (data as Conversation[]) ?? []

      // Últimos mensajes de todas mis conversaciones (RLS: solo las mías)
      const lastByConv = new Map<string, Message>()
      const unreadByConv = new Map<string, number>()
      if (convs.length) {
        const { data: msgs } = await supabase
          .from('messages')
          .select('id, conversation_id, sender_id, body, is_read, created_at')
          .in('conversation_id', convs.map(c => c.id))
          .order('created_at', { ascending: false })
          .limit(1000)
        for (const m of (msgs ?? []) as Message[]) {
          if (!lastByConv.has(m.conversation_id)) lastByConv.set(m.conversation_id, m)
          if (!m.is_read && m.sender_id !== userId) {
            unreadByConv.set(m.conversation_id, (unreadByConv.get(m.conversation_id) ?? 0) + 1)
          }
        }
      }

      const activity = (c: Conversation) => new Date(c.last_message?.created_at ?? c.created_at).getTime()
      conversations.value = convs
        .map(c => ({ ...c, last_message: lastByConv.get(c.id), unread_count: unreadByConv.get(c.id) ?? 0 }))
        .sort((a, b) => activity(b) - activity(a))
    } catch (err) {
      console.error('No se pudieron cargar las conversaciones:', err)
      if (!silent) conversations.value = []
    } finally {
      if (!silent) loadingConvs.value = false
    }
  }

  async function markAsRead(conversationId: string) {
    const { error } = await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('conversation_id', conversationId)
      .neq('sender_id', userId)
      .eq('is_read', false)
    if (error) console.error('No se pudieron marcar los mensajes como leídos:', error)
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
      console.error('No se pudieron cargar los mensajes:', err)
      messages.value = []
    } finally {
      loadingMsgs.value = false
    }
    // No afecta el spinner; si falla, solo se registra
    await markAsRead(conversationId)
  }

  // Agrega un mensaje si todavía no está (el propio llega por el insert Y por
  // tiempo real: así no se duplica)
  function addMessage(msg: Message) {
    if (!messages.value.some(m => m.id === msg.id)) messages.value.push(msg)
  }

  function subscribeToMessages(conversationId: string) {
    unsubscribe()
    const filter = `conversation_id=eq.${conversationId}`
    channel = supabase
      .channel(`conv:${conversationId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter }, (payload) => {
        const msg = payload.new as Message
        addMessage(msg)
        // Lo estoy viendo: queda leído
        if (msg.sender_id !== userId) {
          supabase.from('messages').update({ is_read: true }).eq('id', msg.id).then(({ error }) => {
            if (error) console.error('No se pudo marcar el mensaje como leído:', error)
          })
        }
      })
      // La otra persona leyó mis mensajes: doble tilde
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter }, (payload) => {
        const updated = payload.new as Message
        const local = messages.value.find(m => m.id === updated.id)
        if (local) local.is_read = updated.is_read
      })
      .subscribe()
  }

  function unsubscribe() {
    if (channel) { supabase.removeChannel(channel); channel = null }
  }

  // El mensaje aparece apenas lo confirma la base, sin esperar al tiempo real
  async function sendMessage(conversationId: string, body: string) {
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: conversationId, sender_id: userId, body: body.trim() })
      .select()
      .single()
    if (error) throw new Error(error.message)
    if (data) addMessage(data as Message)
  }

  onUnmounted(unsubscribe)

  return {
    conversations, messages, loadingConvs, loadingMsgs,
    fetchConversations, fetchMessages, subscribeToMessages, unsubscribe, sendMessage
  }
}
