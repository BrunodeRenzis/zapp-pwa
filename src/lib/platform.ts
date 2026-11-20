import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'
import { Share } from '@capacitor/share'

export const isNative = (): boolean => Capacitor.isNativePlatform()

export function appOrigin(): string {
  if (!isNative()) return window.location.origin
  return (import.meta.env.VITE_APP_URL ?? '').replace(/\/+$/, '')
}

let lastDeepLinkAt = 0
export function notifyDeepLinked(): void {
  lastDeepLinkAt = Date.now()
}

export type CheckoutOutcome = 'navigated' | 'closed' | 'linked'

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
  await new Promise((r) => setTimeout(r, 400))
  return Date.now() - lastDeepLinkAt < 10_000 ? 'linked' : 'closed'
}

export async function shareLink(data: { title: string; text: string; url: string }): Promise<boolean> {
  if (isNative()) {
    await Share.share({ ...data, dialogTitle: data.title })
    return true
  }
  if (!navigator.share) return false
  await navigator.share(data)
  return true
}
