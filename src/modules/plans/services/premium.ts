import { supabase } from '@/lib/supabase'
import { invokeFunction, functionErrorMessage } from '@/lib/functions'
import { appOrigin } from '@/lib/platform'
import type { Plan } from '@/types/database'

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

  const clientPlan = plans.find(p => /cliente/i.test(p.name)) ?? plans[0]
  const proPlan = plans.find(p => !/cliente/i.test(p.name)) ?? plans[plans.length - 1]
  return isProfessional ? proPlan : clientPlan
}

export async function startPremiumCheckout(planId: string): Promise<string> {
  const { data, error } = await invokeFunction<{ init_point: string }>('create-preference', {
    plan_id: planId,
    return_origin: appOrigin() || undefined
  })

  if (error) {
    const detail = await functionErrorMessage(error)
    throw new Error(detail ? `No se pudo iniciar el pago: ${detail}` : 'No pudimos iniciar el pago. Intentá de nuevo.')
  }

  if (!data?.init_point) throw new Error('MercadoPago no devolvió un punto de pago.')
  return data.init_point as string
}

export async function isSubscriptionPaymentApplied(mpPaymentId: string): Promise<boolean> {
  const { data } = await supabase
    .from('subscription_payments')
    .select('mp_payment_id')
    .eq('mp_payment_id', mpPaymentId)
    .maybeSingle()
  return !!data
}

export async function cancelSubscription(): Promise<void> {
  const { error } = await supabase.rpc('cancel_my_subscription')
  if (error) throw new Error(error.message)
}
