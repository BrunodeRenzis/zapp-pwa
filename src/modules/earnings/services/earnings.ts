import { supabase } from '@/lib/supabase'
import type { JobPayment, WithdrawalRequest } from '@/types/database'

// =============================================================================
// Mis ganancias (profesional)
// El saldo se calcula a partir de los pagos de trabajos y los retiros. Lo que se
// muestra acá es informativo: al pedir un retiro, el saldo real lo valida la
// función `request_withdrawal` en el servidor.
// =============================================================================

export interface EarningsPayment extends JobPayment {
  job?: { title: string } | null
}

export interface EarningsTotals {
  inEscrow: number   // pagos de trabajos en curso (en garantía)
  available: number  // liberados y todavía no retirados
  requested: number  // retiros pedidos, pendientes de transferencia
  withdrawn: number  // retiros ya transferidos
}

/** Pagos (ya cobrados) y retiros del profesional, del más nuevo al más viejo. */
export async function fetchEarnings(professionalId: string) {
  const [payments, withdrawals] = await Promise.all([
    supabase
      .from('job_payments')
      .select('*, job:jobs(title)')
      .eq('professional_id', professionalId)
      .in('status', ['approved', 'released', 'refunded'])
      .order('created_at', { ascending: false }),
    supabase
      .from('withdrawal_requests')
      .select('*')
      .eq('professional_id', professionalId)
      .order('created_at', { ascending: false })
  ])

  if (payments.error) throw payments.error
  if (withdrawals.error) throw withdrawals.error

  return {
    payments: (payments.data ?? []) as EarningsPayment[],
    withdrawals: (withdrawals.data ?? []) as WithdrawalRequest[]
  }
}

export function summarizeEarnings(
  payments: EarningsPayment[],
  withdrawals: WithdrawalRequest[]
): EarningsTotals {
  const sum = (values: number[]) => values.reduce((acc, v) => acc + v, 0)
  const netOf = (status: JobPayment['status']) =>
    sum(payments.filter(p => p.status === status).map(p => Number(p.professional_net)))
  const amountOf = (status: WithdrawalRequest['status']) =>
    sum(withdrawals.filter(w => w.status === status).map(w => Number(w.amount)))

  const released = netOf('released')
  const requested = amountOf('requested')
  const withdrawn = amountOf('paid')

  return {
    inEscrow: netOf('approved'),
    available: Math.max(0, released - requested - withdrawn),
    requested,
    withdrawn
  }
}

/** Pide el retiro de TODO el saldo disponible al CVU/alias indicado. */
export async function requestWithdrawal(destination: string): Promise<WithdrawalRequest> {
  const { data, error } = await supabase.rpc('request_withdrawal', { p_destination: destination })
  if (error) throw new Error(error.message)
  return data as WithdrawalRequest
}
