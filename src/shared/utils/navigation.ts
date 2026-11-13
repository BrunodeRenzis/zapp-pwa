/**
 * Ruta a la que volver después de iniciar sesión o registrarse (?redirect=/ruta).
 * Solo acepta rutas de la app: una dirección de otro sitio (https://… o //…)
 * devuelve null, así un link armado no puede sacar a la persona de Zapp.
 */
export function safeRedirect(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const isAppPath = value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
  return isAppPath ? value : null
}
