import { computed, ref } from 'vue'
import { isNative } from '@/lib/platform'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const CLAVE_OCULTO = 'zapp:instalar-oculto-hasta'
const DIAS_OCULTO = 7

const promptEvent = ref<BeforeInstallPromptEvent | null>(null)
const installed = ref(false)
const hiddenUntil = ref(readHiddenUntil())

function readHiddenUntil(): number {
  try {
    return Number(localStorage.getItem(CLAVE_OCULTO)) || 0
  } catch {
    return 0
  }
}

function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function initPwaInstall(): void {
  if (isNative()) return

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    promptEvent.value = event as BeforeInstallPromptEvent
  })

  window.addEventListener('appinstalled', () => {
    installed.value = true
    promptEvent.value = null
  })
}

export function usePwaInstall() {
  const isInstalled = computed(() => isNative() || installed.value || isStandalone())
  const canPrompt = computed(() => !!promptEvent.value)
  const ios = isIos()

  const mode = computed<'prompt' | 'ios' | null>(() => {
    if (isInstalled.value || Date.now() < hiddenUntil.value) return null
    if (canPrompt.value) return 'prompt'
    if (ios) return 'ios'
    return null
  })

  function hide(): void {
    hiddenUntil.value = Date.now() + DIAS_OCULTO * 24 * 60 * 60 * 1000
    try {
      localStorage.setItem(CLAVE_OCULTO, String(hiddenUntil.value))
    } catch {
    }
  }

  async function install(): Promise<boolean> {
    const event = promptEvent.value
    if (!event) return false
    promptEvent.value = null
    await event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'dismissed') hide()
    return outcome === 'accepted'
  }

  return { mode, isInstalled, canPrompt, isIos: ios, install, hide }
}
