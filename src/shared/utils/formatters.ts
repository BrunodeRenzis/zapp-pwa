import { formatDistanceToNow, format, isToday, isYesterday, isTomorrow, isSameYear, differenceInCalendarDays, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

export function timeAgo(date: string): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es })
}

// Versión corta para las tarjetas: "recién", "hace 5 min", "hace 3 h", "hace 2 d";
// después de una semana, la fecha (12/10)
export function timeAgoShort(date: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 60000))
  if (mins < 1) return 'recién'
  if (mins < 60) return `hace ${mins} min`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.round(hours / 24)
  if (days < 7) return `hace ${days} d`
  return format(new Date(date), 'dd/MM', { locale: es })
}

// Hora de una conversación en la lista: hoy "10:42", ayer "Ayer", en la semana
// el día ("lun"), y si no la fecha ("12/10")
export function formatChatTime(date: string): string {
  const d = new Date(date)
  if (isToday(d)) return format(d, 'HH:mm')
  if (isYesterday(d)) return 'Ayer'
  if (differenceInCalendarDays(new Date(), d) < 7) return format(d, 'EEE', { locale: es })
  return format(d, 'dd/MM')
}

// Separador de día dentro de una conversación: "Hoy", "Ayer" o "12 de octubre"
export function formatDayLabel(date: string): string {
  const d = new Date(date)
  if (isToday(d)) return 'Hoy'
  if (isYesterday(d)) return 'Ayer'
  return format(d, "d 'de' MMMM", { locale: es })
}

export function formatDate(date: string, pattern = 'dd/MM/yyyy'): string {
  return format(new Date(date), pattern, { locale: es })
}

// Fecha estimada de un presupuesto, para leer dentro de una frase ("Llega …"):
// "hoy a las 18:00", "mañana a las 14:30", "20/11 a las 09:00" (con el año solo si no es el actual).
export function formatEstimatedDate(date: string): string {
  const parsedDate = parseISO(date)
  const dateLabel = isToday(parsedDate)
    ? 'hoy'
    : isTomorrow(parsedDate)
      ? 'mañana'
      : format(parsedDate, isSameYear(parsedDate, new Date()) ? 'dd/MM' : 'dd/MM/yyyy', { locale: es })
  // "a la 01:30" (la una), "a las 14:30"
  const preposition = parsedDate.getHours() === 1 ? 'a la' : 'a las'
  return `${dateLabel} ${preposition} ${format(parsedDate, 'HH:mm', { locale: es })}`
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

// Color del texto de la urgencia (en la línea de datos de las tarjetas)
export function urgencyTextColor(urgency: string): string {
  const map: Record<string, string> = {
    urgente: 'text-terracota',
    esta_semana: 'text-amber-600',
    flexible: 'text-green-600'
  }
  return map[urgency] ?? 'text-azul-medio'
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
