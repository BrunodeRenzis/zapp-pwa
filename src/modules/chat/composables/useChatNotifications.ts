import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'

export interface ChatNotification {
  conversationId: string
  name: string
  avatarUrl: string | null
  jobTitle: string | null
  unread: number
  lastBody: string
  lastAt: string
}

interface PersonRow { full_name: string | null; avatar_url: string | null }
interface ConversationRow {
  id: string
  client_id: string
  job: { title: string | null } | null
  client: PersonRow | null
  professional: PersonRow | null
}

const all = ref<ChatNotification[]>([])
const activeConversationId = ref<string | null>(null)
const banner = ref<ChatNotification | null>(null)

let notified = new Set<string>()
let firstLoad = true
let currentUser: string | null = null

const items = computed(() => all.value.filter(n => n.conversationId !== activeConversationId.value))

async function refresh(userId: string | undefined) {
  if (!userId) return
  if (userId !== currentUser) {
    currentUser = userId
    notified = new Set()
    firstLoad = true
    banner.value = null
  }
  const { data: msgs, error } = await supabase
    .from('messages')
    .select('conversation_id, body, created_at')
    .eq('is_read', false)
    .neq('sender_id', userId)
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) { console.error('No se pudieron cargar los mensajes sin leer:', error); return }

  const byConv = new Map<string, { unread: number; lastBody: string; lastAt: string }>()
  for (const m of msgs ?? []) {
    const group = byConv.get(m.conversation_id)
    if (group) group.unread++
    else byConv.set(m.conversation_id, { unread: 1, lastBody: m.body, lastAt: m.created_at })
  }

  let convs: ConversationRow[] = []
  if (byConv.size) {
    const { data, error: convError } = await supabase
      .from('conversations')
      .select(`
        id, client_id,
        job:jobs(title),
        client:profiles!conversations_client_id_fkey(full_name, avatar_url),
        professional:profiles!conversations_professional_id_fkey(full_name, avatar_url)
      `)
      .in('id', [...byConv.keys()])
    if (convError) { console.error('No se pudieron cargar las conversaciones de los mensajes sin leer:', convError); return }
    convs = (data ?? []) as unknown as ConversationRow[]
  }

  const next = convs
    .filter(c => byConv.has(c.id))
    .map(c => {
      const other = c.client_id === userId ? c.professional : c.client
      const group = byConv.get(c.id)!
      return {
        conversationId: c.id,
        name: other?.full_name || (c.client_id === userId ? 'El profesional' : 'El cliente'),
        avatarUrl: other?.avatar_url ?? null,
        jobTitle: c.job?.title ?? null,
        ...group
      }
    })
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt))

  if (!firstLoad) {
    const fresh = next.find(n => !notified.has(n.conversationId) && n.conversationId !== activeConversationId.value)
    if (fresh) banner.value = fresh
  }
  notified = new Set(next.map(n => n.conversationId))
  firstLoad = false
  all.value = next
}

function setActiveConversation(id: string | null) {
  activeConversationId.value = id
  if (id && banner.value?.conversationId === id) banner.value = null
}

function dismissBanner() {
  banner.value = null
}

export function useChatNotifications() {
  return {
    items,
    count: computed(() => items.value.length),
    banner,
    refresh,
    setActiveConversation,
    dismissBanner
  }
}
