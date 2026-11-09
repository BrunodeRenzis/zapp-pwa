// Reglas de una acreditación (matrícula o certificado), compartidas por el registro del profesional
// (RegisterProfessionalForm) y por "Agregar acreditación" desde el perfil (CreateCertificationModal).
// Cada uno suma su campo de rubro (en el registro es una lista, en el perfil uno solo).
import * as yup from 'yup'
import { PHOTO_MAX_MB, todayForDateInput, urlError, type FieldError } from '@/shared/utils/validation'

// Letras (con acentos), números, espacios y signos comunes de un título: "Técnico Sup. en Refrigeración - Cat. II"
const TITLE_RE = /^[\p{L}\d\s.,()°º/-]*$/u
const NO_LETTERS_RE = /^[^\p{L}]*$/u
const DESCRIPTION_RE = /^[\p{L}\d\s.,;:¿?¡!()"'°%+/-]*$/u
const LIMIT = { other: 60, institution: 80, title: 80, number: 30, description: 800 }

const tooLong = (max: number) => `Puede tener hasta ${max} caracteres.`

// Las fechas llegan como "2026-11-09" (input date): se comparan como texto, sin pasar por zonas horarias
const isoDate = yup.string().trim().optional()
  .test('fecha', 'Ingresá una fecha válida.', v => !v || /^\d{4}-\d{2}-\d{2}$/.test(v))

export const certificationFields = {
  accreditation_type: yup.string().trim().required('Por favor, seleccione el tipo de acreditación.'),
  accreditation_type_other: yup.string().trim().optional()
    .max(LIMIT.other, tooLong(LIMIT.other))
    .matches(TITLE_RE, 'El tipo de acreditación no puede contener caracteres especiales.')
    .when('accreditation_type', {
      is: 'Otro',
      then: s => s.required('Escribí qué tipo de acreditación es.')
    }),
  issuing_institution: yup.string().trim().required('Por favor, seleccione el organismo emisor.'),
  issuing_institution_other: yup.string().trim().optional()
    .max(LIMIT.institution, tooLong(LIMIT.institution))
    .matches(TITLE_RE, 'La institución emisora no puede contener caracteres especiales.')
    .when('issuing_institution', {
      is: 'Otro',
      then: s => s.required('Escribí qué organismo la emitió.')
    }),
  professional_title: yup.string().trim()
    .required('Por favor, ingrese el título de la acreditación.')
    .max(LIMIT.title, tooLong(LIMIT.title))
    .matches(TITLE_RE, 'El título de la acreditación no puede contener caracteres especiales.'),
  registration_number: yup.string().trim().optional()
    .max(LIMIT.number, tooLong(LIMIT.number))
    .matches(NO_LETTERS_RE, 'El número de la acreditación no puede contener letras.'),
  professional_category_number: yup.string().trim().optional()
    .max(LIMIT.number, tooLong(LIMIT.number))
    .matches(TITLE_RE, 'La categoría profesional no puede contener caracteres especiales.'),
  issuing_date: isoDate
    .test('pasada', 'La fecha de emisión no puede ser posterior a hoy.', v => !v || v <= todayForDateInput()),
  expiration_date: isoDate
    .test('vigente', 'La acreditación ya venció: cargá una vigente.', v => !v || v >= todayForDateInput())
    .test('despues', 'El vencimiento tiene que ser posterior a la emisión.', function (v) {
      const from = this.parent.issuing_date as string | undefined
      return !v || !from || v > from
    }),
  verification_link: yup.string().trim().optional()
    .test('link', 'Ingresá un link completo, que empiece con https://', v => !urlError(v ?? '')),
  description: yup.string().optional()
    .max(LIMIT.description, `La descripción no puede superar los ${LIMIT.description} caracteres.`)
    .matches(DESCRIPTION_RE, 'La descripción no puede contener caracteres especiales.')
}

// Archivo de la matrícula o certificado: foto o PDF, hasta PHOTO_MAX_MB
export function licenseFileError(file: File, allowPdf = true): FieldError {
  const isImage = file.type.startsWith('image/')
  const isPdf = file.type === 'application/pdf'
  if (!isImage && !(allowPdf && isPdf)) return allowPdf ? 'Subí una foto o un PDF.' : 'Subí una foto.'
  if (file.size > PHOTO_MAX_MB * 1024 * 1024) return `El archivo tiene que pesar menos de ${PHOTO_MAX_MB} MB.`
}
