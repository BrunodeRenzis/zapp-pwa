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
export function isCertificationExpired(c: Pick<Certifications, 'is_expired' | 'expiration_date'>): boolean {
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

type ReviewFields = Pick<Certifications, 'is_checked' | 'is_active' | 'is_expired' | 'expiration_date'>

// Tuvo acreditaciones aprobadas y se le vencieron todas, sin una renovada
// esperando revisión. En la base, la tarea diaria de 09_acreditaciones.sql le
// saca la verificación; la app lo muestra apenas vence.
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

// ── Validación (registro del profesional y modal "Agregar acreditación") ──

export interface CertificationDraft {
  accreditation_type: string
  accreditation_type_other?: string
  issuing_institution: string
  issuing_institution_other?: string
  professional_title: string
  issuing_date: string
  expiration_date: string
  verification_link: string
}

export type CertificationErrors = Partial<Record<keyof CertificationDraft, string>>

// Fecha de hoy como "AAAA-MM-DD" (local), para comparar con los <input type="date">
function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Devuelve un error por campo (vacío si está todo bien). `hasExpiration` y
 * `hasVerificationLink` son las respuestas "Sí" de las preguntas del formulario.
 */
export function validateCertification(
  d: CertificationDraft,
  opts: { hasExpiration: boolean; hasVerificationLink: boolean }
): CertificationErrors {
  const e: CertificationErrors = {}
  const filled = (v?: string) => !!v?.trim()

  if (!filled(d.accreditation_type)) e.accreditation_type = 'Elegí el tipo de acreditación.'
  else if (d.accreditation_type === 'Otro' && !filled(d.accreditation_type_other)) {
    e.accreditation_type_other = 'Escribí qué tipo de acreditación es.'
  }

  if (!filled(d.issuing_institution)) e.issuing_institution = 'Elegí el organismo emisor.'
  else if (d.issuing_institution === 'Otro' && !filled(d.issuing_institution_other)) {
    e.issuing_institution_other = 'Escribí el nombre del organismo emisor.'
  }

  if (!filled(d.professional_title)) e.professional_title = 'Escribí el título de la acreditación.'
  else if (d.professional_title.trim().length < 3) e.professional_title = 'El título es muy corto.'

  if (opts.hasExpiration) {
    const today = todayISO()
    if (!d.issuing_date) e.issuing_date = 'Indicá desde cuándo vale.'
    else if (d.issuing_date > today) e.issuing_date = 'La fecha de emisión no puede ser futura.'
    if (!d.expiration_date) e.expiration_date = 'Indicá hasta cuándo vale.'
    else if (d.issuing_date && d.expiration_date <= d.issuing_date) {
      e.expiration_date = 'Tiene que ser posterior a la fecha de emisión.'
    } else if (d.expiration_date < today) {
      e.expiration_date = 'Esta acreditación ya venció: cargá una vigente.'
    }
  }

  if (opts.hasVerificationLink && filled(d.verification_link) && !isHttpUrl(d.verification_link.trim())) {
    e.verification_link = 'Pegá el link completo (empieza con https://).'
  }

  return e
}
