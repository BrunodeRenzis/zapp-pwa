import { supabase } from '@/lib/supabase'
import type { Plan } from '@/types/database'

// =============================================================================
// Servicio de checkout Premium (MercadoPago)
// Centraliza las llamadas a Supabase y a la Edge Function `create-preference`.
// =============================================================================

/**
 * Trae el plan Premium que corresponde al rol del usuario.
 * En la base hay dos planes pagos: "Premium Cliente" (clientes) y "Premium"
 * (profesionales, con más rubros). Elegimos por rol, con fallback por precio.
 */
export async function getPremiumPlan(isProfessional: boolean): Promise<Plan | null> {
  const { data, error } = await supabase
    .from('plans')
    .select('*')
    .eq('is_active', true)
    .gt('price', 0)
    .order('price', { ascending: true })

  if (error) throw error
  const plans = (data as Plan[] | null) ?? []
  if (plans.length === 0) return null
  if (plans.length === 1) return plans[0]

  // El plan de cliente es el que menciona "cliente"; el de profesional, el otro.
  const clientPlan = plans.find(p => /cliente/i.test(p.name)) ?? plans[0]
  const proPlan = plans.find(p => !/cliente/i.test(p.name)) ?? plans[plans.length - 1]
  return isProfessional ? proPlan : clientPlan
}

/**
 * Llama a la Edge Function `create-preference` (server-side) y devuelve el
 * `init_point` de MercadoPago al que hay que redirigir al usuario.
 * Equivale a lo que en la referencia hacía CheckoutController::iniciar().
 */
export async function startPremiumCheckout(planId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('create-preference', {
    body: { plan_id: planId },
  })

  if (error) {
    // La function devuelve el detalle en el cuerpo (error.context es la Response).
    let detail = ''
    try {
      const ctx = (error as { context?: Response }).context
      const body = ctx && typeof ctx.json === 'function' ? await ctx.json() : null
      if (body?.error) detail = body.error
      console.error('[create-preference] fallo:', body ?? error)
    } catch {
      console.error('[create-preference] fallo (sin cuerpo):', error)
    }
    throw new Error(detail ? `No se pudo iniciar el pago: ${detail}` : 'No pudimos iniciar el pago. Intentá de nuevo.')
  }

  if (!data?.init_point) throw new Error('MercadoPago no devolvió un punto de pago.')
  return data.init_point as string
}

// La activación del premium la hace el webhook `mp-webhook` (server-side, con
// service role) tras verificar el pago con MercadoPago. El frontend ya no activa
// nada: la pantalla de éxito solo espera a que el webhook refleje el cambio.
