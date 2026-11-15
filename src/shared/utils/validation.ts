import { formatCurrency } from '@/shared/utils/formatters'

export type FieldError = string | undefined

export const LIMITS = {
  fullName: 80,
  email: 254,
  passwordMin: 8,
  passwordMax: 72,
  place: 60,
  address: 150,
  professionalTitle: 60,
  profileDescription: 800,
  jobTitle: 80,
  jobDescription: 1000,
  quoteMessage: 500,
  finishMessage: 500,
  reportDescription: 1000,
  reviewComment: 500,
  chatMessage: 2000,
  search: 60
} as const

export const QUOTE_AMOUNT = { min: 1000, max: 100_000_000 } as const
export const PHOTO_MAX_MB = 10

export const onlyLetters = (v: string) => v.replace(/[^\p{L}\s'.-]/gu, '')
export const onlyDigits = (v: string) => v.replace(/\D/g, '')
export const onlyPhone = (v: string) => v.replace(/[^\d+\-\s()]/g, '')

const LETTERS = /^[\p{L}\s'.-]+$/u
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const tooLong = (max: number) => `Puede tener hasta ${max} caracteres.`

export function fullNameError(value: string): FieldError {
  const v = value.trim()
  if (!v) return 'Ingresá tu nombre y apellido.'
  if (/\d/.test(v)) return 'El nombre no puede tener números.'
  if (!LETTERS.test(v)) return 'El nombre solo puede tener letras.'
  if (v.split(/\s+/).filter(w => /\p{L}/u.test(w)).length < 2) return 'Ingresá tu nombre y apellido.'
  if (v.length > LIMITS.fullName) return tooLong(LIMITS.fullName)
}

export function dniError(value: string): FieldError {
  const v = value.trim()
  if (!v) return 'Ingresá tu DNI.'
  if (!/^\d+$/.test(v)) return 'El DNI solo puede tener números, sin puntos ni espacios.'
  if (!/^[1-9]\d{6,7}$/.test(v)) return 'El DNI tiene 7 u 8 números.'
}

export function phoneError(value: string, required = false): FieldError {
  const v = value.trim()
  if (!v) return required ? 'Ingresá tu teléfono.' : undefined
  if (/[^\d+\-\s()]/.test(v)) return 'El teléfono solo puede tener números.'
  const digits = v.replace(/\D/g, '').length
  if (digits < 10 || digits > 13) return 'Ingresá el teléfono con código de área, ej.: 11 1234-5678.'
}

export function emailError(value: string): FieldError {
  const v = value.trim()
  if (!v) return 'Ingresá tu email.'
  if (v.length > LIMITS.email || !EMAIL_RE.test(v)) return 'El email no es válido. Revisalo, ej.: tu@email.com.'
}

export function newPasswordError(value: string): FieldError {
  if (!value) return 'Ingresá una contraseña.'
  if (value.length < LIMITS.passwordMin) return `La contraseña tiene que tener al menos ${LIMITS.passwordMin} caracteres.`
  if (value.length > LIMITS.passwordMax) return `La contraseña puede tener hasta ${LIMITS.passwordMax} caracteres.`
  if (!/\p{L}/u.test(value) || !/\d/.test(value)) return 'Usá letras y números.'
}

export function passwordConfirmError(password: string, confirm: string): FieldError {
  if (!confirm) return 'Repetí la contraseña.'
  if (password !== confirm) return 'Las contraseñas no coinciden.'
}

export function placeError(value: string, what: 'ciudad' | 'provincia', required = true): FieldError {
  const v = value.trim()
  if (!v) return required ? `Ingresá la ${what}.` : undefined
  if (/\d/.test(v)) return `La ${what} no puede tener números.`
  if (!LETTERS.test(v)) return `La ${what} solo puede tener letras.`
  if (v.length < 2) return `Revisá la ${what}.`
  if (v.length > LIMITS.place) return tooLong(LIMITS.place)
}

export function addressError(value: string, required = true): FieldError {
  const v = value.trim()
  if (!v) return required ? 'Ingresá la dirección.' : undefined
  if (v.length < 3) return 'Revisá la dirección.'
  if (v.length > LIMITS.address) return tooLong(LIMITS.address)
}

export function textError(value: string, opts: { max: number; min?: number; required?: string }): FieldError {
  const v = value.trim()
  if (!v) return opts.required
  if (opts.min && v.length < opts.min) return `Escribí al menos ${opts.min} caracteres.`
  if (v.length > opts.max) return tooLong(opts.max)
}

export function urlError(value: string): FieldError {
  const v = value.trim()
  if (!v) return
  try {
    const url = new URL(v)
    if ((url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.includes('.')) return
  } catch {  }
  return 'Ingresá un link completo, que empiece con https://'
}

export function quoteAmountError(raw: string | number): FieldError {
  const v = String(raw ?? '').trim()
  if (!v) return 'Ingresá el monto.'
  const n = Number(v)
  if (!Number.isFinite(n)) return 'Ingresá un monto válido.'
  if (!Number.isInteger(n)) return 'Ingresá el monto sin centavos.'
  if (n < QUOTE_AMOUNT.min) return `El monto mínimo es ${formatCurrency(QUOTE_AMOUNT.min)}.`
  if (n > QUOTE_AMOUNT.max) return `El monto máximo es ${formatCurrency(QUOTE_AMOUNT.max)}.`
}

export function cbuChecksumOk(digits: string): boolean {
  if (!/^\d{22}$/.test(digits)) return false
  const d = [...digits].map(Number)
  const check = (from: number, weights: number[]) =>
    (10 - (weights.reduce((sum, w, i) => sum + w * d[from + i], 0) % 10)) % 10
  return check(0, [7, 1, 3, 9, 7, 1, 3]) === d[7] &&
    check(8, [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3]) === d[21]
}

export function withdrawalDestinationError(value: string): FieldError {
  const v = value.trim()
  if (!v) return 'Ingresá tu CVU, CBU o alias.'
  const digits = v.replace(/[\s-]/g, '')
  if (/^\d+$/.test(digits)) {
    if (digits.length !== 22) return 'El CVU o CBU tiene 22 números.'
    if (!cbuChecksumOk(digits)) return 'Ese CVU o CBU no es válido. Revisá los números.'
    return
  }
  if (!/^[a-zA-Z0-9.-]+$/.test(v)) return 'El alias solo puede tener letras, números, puntos y guiones.'
  if (v.length < 6 || v.length > 20) return 'El alias tiene entre 6 y 20 caracteres.'
}

export function upcomingDateTimeError(value: string): FieldError {
  if (!value) return
  const time = new Date(value).getTime()
  if (Number.isNaN(time)) return 'Ingresá una fecha válida.'
  if (time < Date.now() - 5 * 60_000) return 'Elegí una fecha y hora que todavía no haya pasado.'
  if (time > Date.now() + 365 * 86_400_000) return 'Elegí una fecha dentro del próximo año.'
}

export function nowForDateTimeInput(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

export function todayForDateInput(): string {
  return nowForDateTimeInput().slice(0, 10)
}

export function imageFileError(file: File, maxMb = PHOTO_MAX_MB): FieldError {
  if (!file.type.startsWith('image/')) return `"${file.name}" no es una foto.`
  if (file.size > maxMb * 1024 * 1024) return `"${file.name}" pesa más de ${maxMb} MB.`
}
