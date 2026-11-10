import { supabase } from '@/lib/supabase'

const SESSION_EXPIRED = 'Tu sesión venció. Cerrá sesión y volvé a ingresar.'

function statusOf(error: unknown): number | undefined {
  return (error as { context?: Response } | null)?.context?.status
}

/**
 * Llama a una Edge Function. Si responde 401 (token vencido), renueva la sesión
 * y reintenta una vez antes de dar el error.
 */
export async function invokeFunction<T = unknown>(name: string, body: Record<string, unknown>) {
  let result = await supabase.functions.invoke<T>(name, { body })
  if (result.error && statusOf(result.error) === 401) {
    const { error: refreshError } = await supabase.auth.refreshSession()
    if (!refreshError) result = await supabase.functions.invoke<T>(name, { body })
  }
  return result
}

// Extrae el mensaje de error que devuelve una Edge Function ({ error: '...' }).
// Cuando la function responde con un status no-2xx, supabase.functions.invoke
// deja la Response original en error.context.
export async function functionErrorMessage(error: unknown): Promise<string | null> {
  if (statusOf(error) === 401) return SESSION_EXPIRED
  try {
    const ctx = (error as { context?: Response }).context
    const body = ctx && typeof ctx.json === 'function' ? await ctx.json() : null
    console.error('La función del servidor respondió con un error:', body ?? error)
    return body?.error ?? null
  } catch {
    console.error('La función del servidor falló sin dar detalle:', error)
    return null
  }
}
