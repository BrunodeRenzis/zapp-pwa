// Supabase (auth, base de datos, storage) y el navegador devuelven los errores
// en inglés ("Invalid login credentials", "Failed to fetch", ...). Este módulo
// los pasa a español antes de mostrarlos. Los mensajes que ya están en español
// (los nuestros) pasan sin cambios.

type Rule = [RegExp, string | ((m: RegExpMatchArray) => string)]

const RULES: Rule[] = [
  // Inicio de sesión y registro
  [/invalid login credentials/i, 'Email o contraseña incorrectos.'],
  [/email not confirmed/i, 'Tenés que confirmar tu email antes de ingresar. Revisá tu bandeja de entrada.'],
  [/user already registered|already been registered|email address .*already/i, 'Ya existe una cuenta con ese email.'],
  [/password should be at least (\d+)/i, m => `La contraseña debe tener al menos ${m[1]} caracteres.`],
  [/password .*(weak|too short|requirements)/i, 'La contraseña es muy débil. Usá una más larga, con letras y números.'],
  [/new password should be different/i, 'La nueva contraseña tiene que ser distinta de la anterior.'],
  [/unable to validate email|invalid email|email address .*invalid|email.*invalid format/i, 'El email no es válido.'],
  [/signups? not allowed|signup is disabled/i, 'El registro no está disponible en este momento.'],
  [/user not found/i, 'No encontramos una cuenta con esos datos.'],
  [/you can only request this after (\d+) seconds?/i, m => `Por seguridad, esperá ${m[1]} segundos antes de volver a intentarlo.`],
  [/rate limit|too many requests/i, 'Hiciste demasiados intentos. Esperá unos minutos y probá de nuevo.'],
  [/token has expired or is invalid|otp.?expired|link is invalid or has expired/i, 'El link es inválido o expiró. Pedí uno nuevo.'],
  [/jwt expired|invalid jwt|auth session missing|not authenticated|refresh token/i, 'Tu sesión venció. Volvé a iniciar sesión.'],

  // Conexión
  [/failed to fetch|networkerror|network request failed|load failed|fetch failed/i, 'No hay conexión. Revisá tu internet y probá de nuevo.'],
  [/timeout|timed out/i, 'El servidor tardó demasiado en responder. Probá de nuevo.'],

  // Base de datos
  [/row-level security|permission denied/i, 'No tenés permiso para hacer esta acción.'],
  [/duplicate key .*dni/i, 'Ya existe una cuenta con ese DNI.'],
  [/duplicate key .*email/i, 'Ya existe una cuenta con ese email.'],
  [/duplicate key value/i, 'Ese registro ya existe.'],
  [/violates foreign key/i, 'No se pudo completar la acción porque faltan datos relacionados.'],
  [/violates not-null/i, 'Falta completar un dato obligatorio.'],
  [/violates check constraint|invalid input (syntax|value)/i, 'Algún dato no es válido. Revisalo y probá de nuevo.'],

  // Archivos (storage)
  [/payload too large|exceeded the maximum allowed size|file size/i, 'El archivo es demasiado grande.'],
  [/mime type .*not supported|invalid mime/i, 'Ese tipo de archivo no está permitido.'],
  [/the resource already exists/i, 'Ese archivo ya existe.']
]

// Palabras que delatan un mensaje en inglés que no está en la lista de arriba
const ENGLISH = /\b(the|is|are|was|not|invalid|failed|unable|cannot|could not|already|missing|required|expired|must|should|does|has been|with|this|from|exceeded|denied|unexpected|violates|unknown)\b/i

export function toSpanishError(message: string): string {
  for (const [re, text] of RULES) {
    const m = message.match(re)
    if (m) return typeof text === 'string' ? text : text(m)
  }
  if (ENGLISH.test(message)) {
    console.error('Mensaje de error sin traducción (al usuario se le muestra uno genérico):', message)
    return 'Ocurrió un error inesperado. Probá de nuevo en unos minutos.'
  }
  return message
}
