import { formatDistanceToNow, format, isToday, isYesterday, isTomorrow, isSameYear, differenceInCalendarDays, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

export function timeAgo(date: string): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es })
}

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

export function formatChatTime(date: string): string {
  const d = new Date(date)
  if (isToday(d)) return format(d, 'HH:mm')
  if (isYesterday(d)) return 'Ayer'
  if (differenceInCalendarDays(new Date(), d) < 7) return format(d, 'EEE', { locale: es })
  return format(d, 'dd/MM')
}

export function formatDayLabel(date: string): string {
  const d = new Date(date)
  if (isToday(d)) return 'Hoy'
  if (isYesterday(d)) return 'Ayer'
  return format(d, "d 'de' MMMM", { locale: es })
}

export function formatDate(date: string, pattern = 'dd/MM/yyyy'): string {
  return format(new Date(date), pattern, { locale: es })
}

export function formatEstimatedDate(date: string): string {
  const parsedDate = parseISO(date)
  const dateLabel = isToday(parsedDate)
    ? 'hoy'
    : isTomorrow(parsedDate)
      ? 'mañana'
      : format(parsedDate, isSameYear(parsedDate, new Date()) ? 'dd/MM' : 'dd/MM/yyyy', { locale: es })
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

export function urgencyTextColor(urgency: string): string {
  const map: Record<string, string> = {
    urgente: 'text-terracota',
    esta_semana: 'text-amber-600',
    flexible: 'text-green-600'
  }
  return map[urgency] ?? 'text-azul-medio'
}
