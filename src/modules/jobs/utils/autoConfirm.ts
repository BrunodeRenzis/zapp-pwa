import { formatDate } from '@/shared/utils/formatters'

// Si el cliente no confirma, la base confirma el trabajo sola (y libera el pago)
// a los 3 días de que el profesional lo finalizó, salvo que el cliente lo haya
// denunciado. Ver supabase/sql/13_confirmacion_automatica.sql.
export const AUTO_CONFIRM_DAYS = 3

/** "el miércoles 5/11": día en que se confirma solo, o null si todavía no hay fecha */
export function autoConfirmLabel(finishedAt: string | null | undefined): string | null {
  if (!finishedAt) return null
  const day = new Date(new Date(finishedAt).getTime() + AUTO_CONFIRM_DAYS * 24 * 60 * 60 * 1000)
  return `el ${formatDate(day.toISOString(), "EEEE d/M")}`
}
