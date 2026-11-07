import { supabase } from '@/lib/supabase'
import { invokeFunction, functionErrorMessage } from '@/lib/functions'
import { appOrigin } from '@/lib/platform'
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
  const { data, error } = await invokeFunction<{ init_point: string }>('create-preference', {
    plan_id: planId,
    // MercadoPago vuelve a esta misma dirección, donde está la sesión
    return_origin: appOrigin() || undefined
  })

  if (error) {
    const detail = await functionErrorMessage(error)
    throw new Error(detail ? `No se pudo iniciar el pago: ${detail}` : 'No pudimos iniciar el pago. Intentá de nuevo.')
  }

  if (!data?.init_point) throw new Error('MercadoPago no devolvió un punto de pago.')
  return data.init_point as string
}

// La activación del premium la hace el webhook `mp-webhook` (server-side, con
// service role) tras verificar el pago con MercadoPago. El frontend ya no activa
// nada: la pantalla de éxito solo espera a que el webhook refleje el cambio.

/**
 * ¿El webhook ya aplicó este pago? Sirve también para renovaciones, donde el
 * usuario ya era Premium antes de pagar y no alcanza con mirar isPremium.
 */
export async function isSubscriptionPaymentApplied(mpPaymentId: string): Promise<boolean> {
  const { data } = await supabase
    .from('subscription_payments')
    .select('mp_payment_id')
    .eq('mp_payment_id', mpPaymentId)
    .maybeSingle()
  return !!data
}

/** Cancela la suscripción: el Premium sigue hasta el vencimiento ya pagado. */
export async function cancelSubscription(): Promise<void> {
  const { error } = await supabase.rpc('cancel_my_subscription')
  if (error) throw new Error(error.message)
}
