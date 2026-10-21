import { ref } from 'vue'
import { supabase } from '@/lib/supabase'

// Cantidad de mensajes sin leer de todas mis conversaciones (contador de la
// pestaña "Chat" de la barra de abajo). Compartido en toda la app.
const unreadCount = ref(0)

export function useUnreadMessages() {
  async function refreshUnread(userId: string | undefined) {
    if (!userId) return
    // RLS de messages: solo se cuentan las conversaciones donde participo
    const { count, error } = await supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false)
      .neq('sender_id', userId)
    if (error) { console.error('Error contando mensajes sin leer:', error); return }
    unreadCount.value = count ?? 0
  }

  return { unreadCount, refreshUnread }
}
