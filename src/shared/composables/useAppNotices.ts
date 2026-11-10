import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'

// Avisos de Zapp en la campana: los que deja la base o el backoffice en
// notification_queue (denuncia resuelta, retiro transferido, etc.). Salen de
// my_notifications y se marcan vistos al abrir la campana (supabase/sql/17).
// Se borran con la X; los vistos se van solos a la semana.
// Estado compartido en toda la app, como las notificaciones del chat.

export interface AppNotice {
  id: string
  title: string
  message: string
  type: string
  created_at: string
  read_at: string | null
}

const notices = ref<AppNotice[]>([])
let currentUser: string | null = null
// La base todavía no tiene el SQL 17: la campana sigue solo con el chat
let unavailable = false

// PGRST202: PostgREST no encuentra la función. 42883: Postgres tampoco.
function isMissingFunction(code: string | undefined) {
  return code === 'PGRST202' || code === '42883'
}

async function refresh(userId: string | undefined) {
  if (!userId) return
  if (userId !== currentUser) {
    currentUser = userId
    notices.value = []
    unavailable = false
  }
  if (unavailable) return
  const { data, error } = await supabase.rpc('my_notifications', { p_limit: 30 })
  if (error) {
    if (isMissingFunction(error.code)) unavailable = true
    else console.error('No se pudieron cargar los avisos:', error)
    return
  }
  // Pudo cambiar de cuenta mientras cargaba
  if (userId === currentUser) notices.value = (data ?? []) as AppNotice[]
}

// Marca como vistos los avisos que se están mostrando (en pantalla al instante)
async function markRead(ids: string[]) {
  if (!ids.length) return
  const now = new Date().toISOString()
  notices.value = notices.value.map(n => (ids.includes(n.id) && !n.read_at ? { ...n, read_at: now } : n))
  const { error } = await supabase.rpc('mark_my_notifications_read', { p_ids: ids })
  if (error) console.error('No se pudieron marcar los avisos como vistos:', error)
}

// La X: lo saca de la campana al instante. Si la base no lo acepta, vuelve a aparecer.
async function dismiss(id: string) {
  notices.value = notices.value.filter(n => n.id !== id)
  const { error } = await supabase.rpc('dismiss_my_notifications', { p_ids: [id] })
  if (error) {
    console.error('No se pudo borrar el aviso:', error)
    await refresh(currentUser ?? undefined)
  }
}

export function useAppNotices() {
  return {
    notices,
    unreadCount: computed(() => notices.value.filter(n => !n.read_at).length),
    refresh,
    markRead,
    dismiss
  }
}
