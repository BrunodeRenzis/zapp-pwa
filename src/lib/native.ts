import type { Router } from 'vue-router'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { supabase } from '@/lib/supabase'
import { isNative, notifyDeepLinked } from '@/lib/platform'

export function initNative(router: Router): void {
  if (!isNative()) return

  App.addListener('appUrlOpen', async ({ url }) => {
    let parsed: URL
    try { parsed = new URL(url) } catch { return }

    const path = parsed.protocol === 'zapp:'
      ? `/${parsed.host}${parsed.pathname}`.replace(/\/{2,}/g, '/')
      : parsed.pathname

    const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''))
    const accessToken = hash.get('access_token')
    const refreshToken = hash.get('refresh_token')
    if (accessToken && refreshToken) {
      await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
    }

    notifyDeepLinked()
    try { await Browser.close() } catch {  }
    router.push({ path, query: Object.fromEntries(parsed.searchParams) })
  })
}
