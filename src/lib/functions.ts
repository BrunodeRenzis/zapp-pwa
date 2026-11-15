import { supabase } from '@/lib/supabase'

const SESSION_EXPIRED = 'Tu sesión venció. Cerrá sesión y volvé a ingresar.'

function statusOf(error: unknown): number | undefined {
  return (error as { context?: Response } | null)?.context?.status
}

export async function invokeFunction<T = unknown>(name: string, body: Record<string, unknown>) {
  let result = await supabase.functions.invoke<T>(name, { body })
  if (result.error && statusOf(result.error) === 401) {
    const { error: refreshError } = await supabase.auth.refreshSession()
    if (!refreshError) result = await supabase.functions.invoke<T>(name, { body })
  }
  return result
}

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
