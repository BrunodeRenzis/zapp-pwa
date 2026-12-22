import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Ref } from 'vue'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const openDialogs: symbol[] = []

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
    .filter(el => el.getAttribute('aria-hidden') !== 'true' && el.getClientRects().length > 0)
}

export function useDialogA11y(
  dialog: Ref<HTMLElement | null | undefined>,
  close: () => void,
  active: Ref<boolean> = ref(true)
) {
  const id = Symbol('dialog')
  let previouslyFocused: HTMLElement | null = null
  let listening = false

  function onKeydown(event: KeyboardEvent) {
    if (openDialogs[openDialogs.length - 1] !== id) return

    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }

    const root = dialog.value
    if (event.key !== 'Tab' || !root) return

    const items = focusableIn(root)
    if (!items.length) {
      event.preventDefault()
      root.focus()
      return
    }

    const first = items[0]
    const last = items[items.length - 1]
    const current = document.activeElement
    const outside = !root.contains(current)

    if (event.shiftKey && (current === first || current === root || outside)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (current === last || outside)) {
      event.preventDefault()
      first.focus()
    }
  }

  async function activate() {
    if (listening) return
    await nextTick()
    const root = dialog.value
    if (!root || listening) return

    previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    openDialogs.push(id)
    listening = true
    document.addEventListener('keydown', onKeydown)

    if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1')
    const initial = root.querySelector<HTMLElement>('[data-autofocus]') ?? root
    initial.focus({ preventScroll: true })
  }

  function deactivate() {
    if (!listening) return
    listening = false
    document.removeEventListener('keydown', onKeydown)

    const index = openDialogs.indexOf(id)
    if (index !== -1) openDialogs.splice(index, 1)

    if (previouslyFocused && document.contains(previouslyFocused)) {
      previouslyFocused.focus({ preventScroll: true })
    }
    previouslyFocused = null
  }

  watch(active, isActive => (isActive ? activate() : deactivate()))
  onMounted(() => { if (active.value) activate() })
  onBeforeUnmount(deactivate)
}
