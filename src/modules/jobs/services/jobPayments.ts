import { supabase } from '@/lib/supabase'
import { invokeFunction, functionErrorMessage } from '@/lib/functions'
import { appOrigin } from '@/lib/platform'
import type { JobPayment } from '@/types/database'

// =============================================================================
// Pagos de trabajos (MercadoPago, modelo garantía)
// El cobro y el inicio del trabajo los hace el servidor: `create-job-preference`
// crea la preferencia y `mp-webhook` confirma el pago y arranca el trabajo.
// =============================================================================

/** Crea la preferencia del trabajo (server-side) y devuelve el init_point de MP. */
export async function startJobCheckout(jobId: string, quoteId: string): Promise<string> {
  const { data, error } = await invokeFunction<{ init_point: string }>('create-job-preference', {
    job_id: jobId,
    quote_id: quoteId,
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

/** Último pago registrado de un trabajo (el que confirma el webhook). */
export async function getLatestJobPayment(jobId: string): Promise<JobPayment | null> {
  const { data, error } = await supabase
    .from('job_payments')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return (data as JobPayment | null) ?? null
}

/** Reembolsa por MP el pago de un trabajo cancelado. Devuelve si hubo reembolso. */
export async function refundJobPayment(jobId: string): Promise<boolean> {
  const { data, error } = await invokeFunction<{ refunded: boolean }>('refund-job-payment', { job_id: jobId })

  if (error) {
    const detail = await functionErrorMessage(error)
    throw new Error(detail ?? 'No se pudo procesar el reembolso.')
  }
  return Boolean(data?.refunded)
}
