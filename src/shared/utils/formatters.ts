import { formatDistanceToNow, format } from 'date-fns'
import { es } from 'date-fns/locale'

export function timeAgo(date: string): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es })
}

export function formatDate(date: string, pattern = 'dd/MM/yyyy'): string {
  return format(new Date(date), pattern, { locale: es })
}

export function formatHour(date: string): string {
  return format(new Date(date), "HH:mm'hs'", { locale: es })
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(amount)
}

export function urgencyLabel(urgency: string): string {
  const map: Record<string, string> = {
    urgente: 'Urgente',
    esta_semana: 'Esta semana',
    flexible: 'Sin urgencia'
  }
  return map[urgency] ?? urgency
}

export function urgencyColor(urgency: string): string {
  const map: Record<string, string> = {
    urgente: 'text-red-600 bg-red-50',
    esta_semana: 'text-terracota bg-orange-50',
    flexible: 'text-azul-gris bg-crema-dark'
  }
  return map[urgency] ?? ''
}

export function jobStatusLabel(status: string): string {
  const map: Record<string, string> = {
    open: 'Abierto',
    quoted: 'Con presupuestos',
    accepted: 'Presupuesto aceptado',
    in_progress: 'En curso',
    completed: 'Completado',
    cancelled: 'Cancelado'
  }
  return map[status] ?? status
}

export function jobStatusColor(status: string): string {
  const map: Record<string, string> = {
    open: 'text-azul-gris bg-slate-100',
    quoted: 'text-amarillo-dark bg-yellow-50',
    accepted: 'text-green-700 bg-green-50',
    in_progress: 'text-azul-acero bg-blue-50',
    completed: 'text-green-700 bg-green-50',
    cancelled: 'text-red-600 bg-red-50'
  }
  return map[status] ?? ''
}

// Estado del trabajo para el cliente (badge resumido)
export function jobEstadoLabel(status: string): string {
  const map: Record<string, string> = {
    open: 'Pendiente',
    quoted: 'Pendiente',
    accepted: 'Pendiente de pago',
    in_progress: 'En proceso',
    completed: 'Finalizado',
    cancelled: 'Cancelado'
  }
  return map[status] ?? status
}

export function jobEstadoBadge(status: string): string {
  const map: Record<string, string> = {
    open: 'bg-dark text-white',
    quoted: 'bg-dark text-white',
    accepted: 'bg-amarillo text-dark',
    in_progress: 'bg-azul-acero text-white',
    completed: 'bg-green-600 text-white',
    cancelled: 'bg-red-500 text-white'
  }
  return map[status] ?? 'bg-dark text-white'
}

// Urgencia: punto + texto de color (pill blanca con borde)
export function urgencyDotColor(urgency: string): string {
  const map: Record<string, string> = {
    urgente: 'bg-terracota',
    esta_semana: 'bg-amber-500',
    flexible: 'bg-green-500'
  }
  return map[urgency] ?? 'bg-azul-medio/50'
}

export function urgencyTextColor(urgency: string): string {
  const map: Record<string, string> = {
    urgente: 'text-terracota',
    esta_semana: 'text-amber-600',
    flexible: 'text-green-600'
  }
  return map[urgency] ?? 'text-azul-medio'
}

// "1 presupuesto" / "3 presupuestos"
export function quotesCountLabel(count: number): string {
  return `${count} presupuesto${count === 1 ? '' : 's'}`
}

export function quoteStatusLabel(status: string): string {
  const map: Record<string, string> = {
    pending: 'Pendiente',
    accepted: 'Aceptado',
    rejected: 'Rechazado',
    withdrawn: 'Retirado'
  }
  return map[status] ?? status
}
