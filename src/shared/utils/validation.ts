// Reglas de validación de los formularios de la app, en un solo lugar: los mismos límites y los
// mismos mensajes en todas las pantallas. Cada regla devuelve el mensaje de error, o undefined si
// el valor está bien. Para mostrarlos en un formulario: useFormErrors (shared/composables).

import { formatCurrency } from '@/shared/utils/formatters'

export type FieldError = string | undefined

// Largo máximo de cada tipo de campo (el input también lo corta con maxlength)
export const LIMITS = {
  fullName: 80,
  email: 254,
  passwordMin: 8,
  passwordMax: 72,
  place: 60, // ciudad y provincia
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

// Monto de un presupuesto (pesos, sin centavos)
export const QUOTE_AMOUNT = { min: 1000, max: 100_000_000 } as const
// Peso máximo de cada foto que se sube (trabajos, finalización, denuncias, acreditaciones)
export const PHOTO_MAX_MB = 10

// ── Saneadores: se aplican al escribir y sacan lo que nunca puede ir en el campo ──
export const onlyLetters = (v: string) => v.replace(/[^\p{L}\s'.-]/gu, '')
export const onlyDigits = (v: string) => v.replace(/\D/g, '')
export const onlyPhone = (v: string) => v.replace(/[^\d+\-\s()]/g, '')

const LETTERS = /^[\p{L}\s'.-]+$/u
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const tooLong = (max: number) => `Puede tener hasta ${max} caracteres.`

// ── Personas ──────────────────────────────────────────────────────────────────
export function fullNameError(value: string): FieldError {
  const v = value.trim()
  if (!v) return 'Ingresá tu nombre y apellido.'
  if (/\d/.test(v)) return 'El nombre no puede tener números.'
  if (!LETTERS.test(v)) return 'El nombre solo puede tener letras.'
  if (v.split(/\s+/).filter(w => /\p{L}/u.test(w)).length < 2) return 'Ingresá tu nombre y apellido.'
  if (v.length > LIMITS.fullName) return tooLong(LIMITS.fullName)
}

// DNI argentino: 7 u 8 números, sin puntos
export function dniError(value: string): FieldError {
  const v = value.trim()
  if (!v) return 'Ingresá tu DNI.'
  if (!/^\d+$/.test(v)) return 'El DNI solo puede tener números, sin puntos ni espacios.'
  if (!/^[1-9]\d{6,7}$/.test(v)) return 'El DNI tiene 7 u 8 números.'
}

// Teléfono con código de área: 10 números (11 1234-5678), hasta 13 con +54 9 o 0 y 15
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

// Contraseña nueva (registro y cambio de contraseña). Para iniciar sesión no se valida el formato.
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

// ── Lugares ───────────────────────────────────────────────────────────────────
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

// ── Textos libres ─────────────────────────────────────────────────────────────
// required: el mensaje si está vacío (sin él, el campo es opcional)
export function textError(value: string, opts: { max: number; min?: number; required?: string }): FieldError {
  const v = value.trim()
  if (!v) return opts.required
  if (opts.min && v.length < opts.min) return `Escribí al menos ${opts.min} caracteres.`
  if (v.length > opts.max) return tooLong(opts.max)
}

// Link (de verificación de una acreditación, por ejemplo)
export function urlError(value: string): FieldError {
  const v = value.trim()
  if (!v) return
  try {
    const url = new URL(v)
    if ((url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.includes('.')) return
  } catch { /* no es un link */ }
  return 'Ingresá un link completo, que empiece con https://'
}

// ── Plata ─────────────────────────────────────────────────────────────────────
export function quoteAmountError(raw: string | number): FieldError {
  const v = String(raw ?? '').trim()
  if (!v) return 'Ingresá el monto.'
  const n = Number(v)
  if (!Number.isFinite(n)) return 'Ingresá un monto válido.'
  if (!Number.isInteger(n)) return 'Ingresá el monto sin centavos.'
  if (n < QUOTE_AMOUNT.min) return `El monto mínimo es ${formatCurrency(QUOTE_AMOUNT.min)}.`
  if (n > QUOTE_AMOUNT.max) return `El monto máximo es ${formatCurrency(QUOTE_AMOUNT.max)}.`
}

// Dígitos verificadores de CBU y CVU (los dos usan el mismo cálculo del BCRA)
export function cbuChecksumOk(digits: string): boolean {
  if (!/^\d{22}$/.test(digits)) return false
  const d = [...digits].map(Number)
  const check = (from: number, weights: number[]) =>
    (10 - (weights.reduce((sum, w, i) => sum + w * d[from + i], 0) % 10)) % 10
  return check(0, [7, 1, 3, 9, 7, 1, 3]) === d[7] &&
    check(8, [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3]) === d[21]
}

// Destino de un retiro: CVU/CBU (22 números) o alias (6 a 20 letras, números, puntos o guiones)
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

// ── Fechas ────────────────────────────────────────────────────────────────────
// Fecha y hora estimada (datetime-local): opcional, desde ahora y hasta dentro de un año
export function upcomingDateTimeError(value: string): FieldError {
  if (!value) return
  const time = new Date(value).getTime()
  if (Number.isNaN(time)) return 'Ingresá una fecha válida.'
  if (time < Date.now() - 5 * 60_000) return 'Elegí una fecha y hora que todavía no haya pasado.'
  if (time > Date.now() + 365 * 86_400_000) return 'Elegí una fecha dentro del próximo año.'
}

// "2026-11-09T14:30" de ahora, para el min de un input datetime-local
export function nowForDateTimeInput(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

// "2026-11-09" de hoy (hora local), para comparar con inputs de tipo date
export function todayForDateInput(): string {
  return nowForDateTimeInput().slice(0, 10)
}

// ── Archivos ──────────────────────────────────────────────────────────────────
export function imageFileError(file: File, maxMb = PHOTO_MAX_MB): FieldError {
  if (!file.type.startsWith('image/')) return `"${file.name}" no es una foto.`
  if (file.size > maxMb * 1024 * 1024) return `"${file.name}" pesa más de ${maxMb} MB.`
}
