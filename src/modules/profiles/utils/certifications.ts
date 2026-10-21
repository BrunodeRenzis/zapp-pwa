import type { Certifications } from '@/types/database'
import type { Tone } from '@/shared/utils/tones'

// Lo que se muestra de una acreditación (matrícula / certificación), igual en
// Mi perfil y en el perfil público.

// El tipo se guarda sin tildes (valor del <select> del modal)
const TYPE_LABEL: Record<string, string> = {
  Matricula: 'Matrícula',
  Certificacion: 'Certificación',
  'Formacion-Profesional': 'Formación profesional'
}

export function certificationType(c: Certifications): string {
  if (c.accreditation_type === 'Otro') return c.accreditation_type_other || 'Otro'
  if (!c.accreditation_type) return '—'
  return TYPE_LABEL[c.accreditation_type] ?? c.accreditation_type
}

export function certificationInstitution(c: Certifications): string {
  if (c.issuing_institution === 'Otro') return c.issuing_institution_other || 'Otro'
  return c.issuing_institution || '—'
}

// La fecha llega como "AAAA-MM-DD": se reordena tal cual (pasarla por Date la
// corre un día por la zona horaria)
export function formatCertDate(value: string | null): string | null {
  if (!value) return null
  const [year, month, day] = value.slice(0, 10).split('-')
  if (!year || !month || !day) return value
  return `${day}-${month}-${year}`
}

// Vencida: marcada en la base o con la fecha de vencimiento ya pasada
export function isCertificationExpired(c: Certifications): boolean {
  if (c.is_expired) return true
  if (!c.expiration_date) return false
  const [year, month, day] = c.expiration_date.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return false
  // Vale hasta el último día inclusive
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return today > new Date(year, month - 1, day)
}

// Estado de la revisión del backoffice
export type ReviewState = 'pending' | 'approved' | 'rejected'

export function reviewState(c: Certifications): ReviewState {
  if (!c.is_checked) return 'pending'
  return c.is_active ? 'approved' : 'rejected'
}

export const REVIEW_LABEL: Record<ReviewState, { label: string; tone: Tone }> = {
  pending: { label: 'En revisión', tone: 'neutral' },
  approved: { label: 'Aprobada', tone: 'verde' },
  rejected: { label: 'Rechazada', tone: 'rojo' }
}
