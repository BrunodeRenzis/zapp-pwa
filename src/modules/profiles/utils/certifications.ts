import type { Certifications } from '@/types/database'
import type { Tone } from '@/shared/utils/tones'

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

export function formatCertDate(value: string | null): string | null {
  if (!value) return null
  const [year, month, day] = value.slice(0, 10).split('-')
  if (!year || !month || !day) return value
  return `${day}-${month}-${year}`
}

export function isCertificationExpired(c: Pick<Certifications, 'is_expired' | 'expiration_date'>): boolean {
  if (c.is_expired) return true
  if (!c.expiration_date) return false
  const [year, month, day] = c.expiration_date.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return today > new Date(year, month - 1, day)
}

export type ReviewState = 'pending' | 'approved' | 'rejected'

export function reviewState(c: Certifications): ReviewState {
  if (!c.is_checked) return 'pending'
  return c.is_active ? 'approved' : 'rejected'
}

type ReviewFields = Pick<Certifications, 'is_checked' | 'is_active' | 'is_expired' | 'expiration_date'>

export function approvalsExpired(certs: ReviewFields[]): boolean {
  const approved = certs.filter(c => c.is_checked && c.is_active)
  const pending = certs.filter(c => !c.is_checked)
  return approved.length > 0 && approved.every(isCertificationExpired) && pending.length === 0
}

export const REVIEW_LABEL: Record<ReviewState, { label: string; tone: Tone }> = {
  pending: { label: 'En revisión', tone: 'neutral' },
  approved: { label: 'Aprobada', tone: 'verde' },
  rejected: { label: 'Rechazada', tone: 'rojo' }
}
