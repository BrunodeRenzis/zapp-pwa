import { ref } from 'vue'
import { toSpanishError } from '@/lib/errorMessages'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface Toast {
  id: number
  message: string
  type: ToastType
  duration: number
}

const toasts = ref<Toast[]>([])
let nextId = 0

function push(message: string, type: ToastType = 'info', duration = 3500) {
  const id = nextId++
  toasts.value.push({ id, message, type, duration })
  setTimeout(() => remove(id), duration)
}

function remove(id: number) {
  toasts.value = toasts.value.filter(t => t.id !== id)
}

export function useToast() {
  return {
    toasts,
    success: (msg: string) => push(msg, 'success'),
    // Los errores pueden venir de Supabase en inglés: se traducen acá, en un solo lugar
    error: (msg: string) => push(toSpanishError(msg), 'error', 5000),
    warning: (msg: string) => push(toSpanishError(msg), 'warning'),
    info: (msg: string) => push(msg, 'info'),
    remove
  }
}
