import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'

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
let unavailable = false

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
  if (userId === currentUser) notices.value = (data ?? []) as AppNotice[]
}

async function markRead(ids: string[]) {
  if (!ids.length) return
  const now = new Date().toISOString()
  notices.value = notices.value.map(n => (ids.includes(n.id) && !n.read_at ? { ...n, read_at: now } : n))
  const { error } = await supabase.rpc('mark_my_notifications_read', { p_ids: ids })
  if (error) console.error('No se pudieron marcar los avisos como vistos:', error)
}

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
