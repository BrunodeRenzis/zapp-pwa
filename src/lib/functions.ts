// Extrae el mensaje de error que devuelve una Edge Function ({ error: '...' }).
// Cuando la function responde con un status no-2xx, supabase.functions.invoke
// deja la Response original en error.context.
export async function functionErrorMessage(error: unknown): Promise<string | null> {
  try {
    const ctx = (error as { context?: Response }).context
    const body = ctx && typeof ctx.json === 'function' ? await ctx.json() : null
    console.error('[edge-function] fallo:', body ?? error)
    return body?.error ?? null
  } catch {
    console.error('[edge-function] fallo (sin cuerpo):', error)
    return null
  }
}
