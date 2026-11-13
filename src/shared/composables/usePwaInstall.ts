import { computed, ref } from 'vue'
import { isNative } from '@/lib/platform'

// =============================================================================
// Instalar Zapp desde el navegador (PWA)
//  - Android y computadora (Chrome, Edge): el navegador avisa con el evento
//    `beforeinstallprompt` que la app se puede instalar. Se guarda y, al tocar
//    "Instalar", abre la ventana de instalación del navegador.
//  - iPhone y iPad: Safari no tiene esa ventana. Se explica cómo agregarla a
//    la pantalla de inicio desde el botón Compartir.
//  - El aviso de arriba (InstallAppBanner) no se muestra en la app nativa (APK),
//    si ya está instalada (abierta desde el ícono) ni durante unos días después
//    de cerrarlo. La pantalla /install (a la que lleva la landing) se muestra siempre.
// =============================================================================

/** Evento del navegador para instalar la PWA (todavía no está en los tipos de TypeScript). */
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

/** Abierta desde el ícono de la pantalla de inicio (ya instalada). */
function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches
}

/** iPhone o iPad (el iPad nuevo se presenta como Mac, pero tiene pantalla táctil). */
function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/**
 * Se llama una sola vez al arrancar (main.ts): el navegador puede avisar que la
 * app se puede instalar antes de que se muestre cualquier pantalla.
 */
export function initPwaInstall(): void {
  if (isNative()) return

  window.addEventListener('beforeinstallprompt', event => {
    // Sin esto, Chrome en Android muestra además su propia barrita de instalación
    event.preventDefault()
    promptEvent.value = event as BeforeInstallPromptEvent
  })

  window.addEventListener('appinstalled', () => {
    installed.value = true
    promptEvent.value = null
  })
}

export function usePwaInstall() {
  /** Ya instalada: abierta desde el ícono, recién instalada o dentro del APK. */
  const isInstalled = computed(() => isNative() || installed.value || isStandalone())
  /** El navegador ya avisó que la puede instalar (botón "Instalar"). */
  const canPrompt = computed(() => !!promptEvent.value)
  const ios = isIos()

  /** Qué aviso mostrar arriba: con botón de instalar, con los pasos de iPhone o ninguno. */
  const mode = computed<'prompt' | 'ios' | null>(() => {
    if (isInstalled.value || Date.now() < hiddenUntil.value) return null
    if (canPrompt.value) return 'prompt'
    if (ios) return 'ios'
    return null
  })

  /** Oculta el aviso por unos días. */
  function hide(): void {
    hiddenUntil.value = Date.now() + DIAS_OCULTO * 24 * 60 * 60 * 1000
    try {
      localStorage.setItem(CLAVE_OCULTO, String(hiddenUntil.value))
    } catch {
      // Sin almacenamiento (navegación privada): se oculta solo hasta recargar
    }
  }

  /** Abre la ventana de instalación del navegador. Devuelve true si la instaló. */
  async function install(): Promise<boolean> {
    const event = promptEvent.value
    if (!event) return false
    // La ventana se puede abrir una sola vez por evento
    promptEvent.value = null
    await event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'dismissed') hide()
    return outcome === 'accepted'
  }

  return { mode, isInstalled, canPrompt, isIos: ios, install, hide }
}
