import type { Router } from 'vue-router'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { supabase } from '@/lib/supabase'
import { isNative, notifyDeepLinked } from '@/lib/platform'

// Solo se carga en la app nativa (ver main.ts). Maneja los links que abren la
// app: `zapp://ruta` o `https://<dominio>/ruta` (App Links). Sirve para volver
// de MercadoPago y para el link de recuperación de contraseña.
export function initNative(router: Router): void {
  if (!isNative()) return

  App.addListener('appUrlOpen', async ({ url }) => {
    let parsed: URL
    try { parsed = new URL(url) } catch { return }

    // zapp://plans/checkout/success → /plans/checkout/success
    const path = parsed.protocol === 'zapp:'
      ? `/${parsed.host}${parsed.pathname}`.replace(/\/{2,}/g, '/')
      : parsed.pathname

    // Link de recuperación con la sesión en el hash (flujo implícito de Supabase)
    const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''))
    const accessToken = hash.get('access_token')
    const refreshToken = hash.get('refresh_token')
    if (accessToken && refreshToken) {
      await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
    }

    notifyDeepLinked()
    try { await Browser.close() } catch { /* en Android no hay nada que cerrar */ }
    router.push({ path, query: Object.fromEntries(parsed.searchParams) })
  })
}
