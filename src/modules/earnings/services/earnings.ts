import { supabase } from '@/lib/supabase'
import type { JobPayment, WithdrawalRequest } from '@/types/database'

export interface EarningsPayment extends JobPayment {
  job?: { title: string } | null
}

export interface EarningsTotals {
  inEscrow: number
  available: number
  requested: number
  withdrawn: number
}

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

export async function requestWithdrawal(destination: string): Promise<WithdrawalRequest> {
  const { data, error } = await supabase.rpc('request_withdrawal', { p_destination: destination })
  if (error) throw new Error(error.message)
  return data as WithdrawalRequest
}
