export function safeRedirect(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const isAppPath = value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
  return isAppPath ? value : null
}
