import { onMounted, onUnmounted } from 'vue'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

export type LiveTable =
  | 'jobs'
  | 'job_quotes'
  | 'job_payments'
  | 'withdrawal_requests'
  | 'profiles'
  | 'user_subscriptions'
  | 'messages'
  | 'notification_queue'
  | 'certifications'

export interface LiveSource {
  table: LiveTable
  // Filtro de Realtime, ej. `client_id=eq.${id}`. Sin filtro llegan todos los
  // cambios que el usuario puede leer (Realtime respeta RLS).
  filter?: string
}

let channelSeq = 0

/**
 * Mantiene una pantalla al día sin que el usuario tenga que recargar: vuelve a
 * ejecutar `refresh` cuando
 *   - cambia algo en las tablas indicadas (Supabase Realtime),
 *   - el usuario vuelve a la app (otra pestaña, o la PWA pasa a primer plano),
 *   - se recupera la conexión.
 * Junta los avisos seguidos en una sola recarga y nunca corre dos a la vez.
 * `refresh` debería recargar en silencio (sin spinner) para que no parpadee.
 *
 * `sources` puede ser una función: se evalúa al montar, cuando ya hay usuario.
 */
export function useLiveRefresh(
  sources: LiveSource[] | (() => LiveSource[]),
  refresh: () => unknown,
  { delay = 400 }: { delay?: number } = {}
) {
  let channel: RealtimeChannel | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let running = false
  let pending = false

  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(run, delay)
  }

  async function run() {
    if (running) { pending = true; return }
    running = true
    try {
      await refresh()
    } catch (e) {
      console.error('No se pudo actualizar la pantalla con los cambios en tiempo real:', e)
    } finally {
      running = false
      if (pending) { pending = false; schedule() }
    }
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') schedule()
  }

  onMounted(() => {
    const list = typeof sources === 'function' ? sources() : sources
    if (list.length) {
      channel = supabase.channel(`live-refresh-${++channelSeq}`)
      for (const { table, filter } of list) {
        channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) },
          schedule
        )
      }
      channel.subscribe()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', schedule)
  })

  onUnmounted(() => {
    clearTimeout(timer)
    if (channel) { supabase.removeChannel(channel); channel = null }
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('online', schedule)
  })
}
