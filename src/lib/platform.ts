import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'
import { Share } from '@capacitor/share'

// =============================================================================
// Plataforma: la misma base de código corre como PWA (navegador) y como app
// nativa (Capacitor, Android). Todo lo que cambia entre una y otra vive acá.
// En el navegador, cada helper hace exactamente lo que hacía el código original.
// =============================================================================

/** true cuando corre dentro de la app nativa (APK), false en el navegador / PWA. */
export const isNative = (): boolean => Capacitor.isNativePlatform()

/**
 * Dirección pública de la app.
 *  - Navegador / PWA: la dirección actual (`window.location.origin`).
 *  - App nativa: `window.location.origin` vale `https://localhost`, que no sirve
 *    para links ni para volver de MercadoPago. Se usa `VITE_APP_URL` (la web
 *    publicada) o '' si no está configurada.
 */
export function appOrigin(): string {
  if (!isNative()) return window.location.origin
  return (import.meta.env.VITE_APP_URL ?? '').replace(/\/+$/, '')
}

// Marca de "volvimos por un link" (deep link): ver notifyDeepLinked()
let lastDeepLinkAt = 0
export function notifyDeepLinked(): void {
  lastDeepLinkAt = Date.now()
}

export type CheckoutOutcome = 'navigated' | 'closed' | 'linked'

/**
 * Abre el checkout de MercadoPago.
 *  - Navegador: sale de la app hacia MercadoPago (igual que antes) → 'navigated'.
 *  - App nativa: lo abre en una pestaña del sistema (Chrome Custom Tabs) y
 *    espera a que el usuario vuelva. → 'closed' si volvió sin más, o
 *    'linked' si volvió por un link que ya navegó a la pantalla de resultado.
 */
export async function openCheckout(url: string): Promise<CheckoutOutcome> {
  if (!isNative()) {
    window.location.href = url
    return 'navigated'
  }

  const closed = new Promise<void>((resolve) => {
    Browser.addListener('browserFinished', () => resolve()).then((handle) => {
      closed.then(() => handle.remove())
    })
  })
  await Browser.open({ url })
  await closed
  // El deep link (si lo hubo) llega a la vez que se cierra la pestaña
  await new Promise((r) => setTimeout(r, 400))
  return Date.now() - lastDeepLinkAt < 10_000 ? 'linked' : 'closed'
}

/**
 * Compartir. Navegador: menú nativo si existe (`navigator.share`), si no `false`
 * para que el llamador copie el link. App nativa: menú del sistema (el WebView
 * de Android no trae `navigator.share`).
 */
export async function shareLink(data: { title: string; text: string; url: string }): Promise<boolean> {
  if (isNative()) {
    await Share.share({ ...data, dialogTitle: data.title })
    return true
  }
  if (!navigator.share) return false
  await navigator.share(data)
  return true
}
