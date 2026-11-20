import { formatDate } from '@/shared/utils/formatters'

export const AUTO_CONFIRM_DAYS = 3

export function autoConfirmLabel(finishedAt: string | null | undefined): string | null {
  if (!finishedAt) return null
  const day = new Date(new Date(finishedAt).getTime() + AUTO_CONFIRM_DAYS * 24 * 60 * 60 * 1000)
  return `el ${formatDate(day.toISOString(), "EEEE d/M")}`
}
