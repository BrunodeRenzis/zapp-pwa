import { supabase } from '@/lib/supabase'
import type { BenefitType, Referral, UserBenefit } from '@/types/database'

export const MAX_REWARDED_REFERRALS = 10

const PENDING_CODE_KEY = 'zapp_referral_code'

export function savePendingReferralCode(code: string) {
  try { localStorage.setItem(PENDING_CODE_KEY, code.trim().toUpperCase()) } catch {  }
}

export function getPendingReferralCode(): string | null {
  try { return localStorage.getItem(PENDING_CODE_KEY) } catch { return null }
}

export function clearPendingReferralCode() {
  try { localStorage.removeItem(PENDING_CODE_KEY) } catch {  }
}

export async function checkReferralCode(code: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('check_referral_code', { p_code: code })
  if (error) throw new Error(error.message)
  return (data as string | null) ?? null
}

export async function applyReferralCode(code: string): Promise<UserBenefit> {
  const { data, error } = await supabase.rpc('apply_referral_code', { p_code: code })
  if (error) throw new Error(error.message)
  return data as UserBenefit
}

export async function getMyReferralCode(): Promise<string> {
  const { data, error } = await supabase.rpc('get_my_referral_code')
  if (error) throw new Error(error.message)
  return data as string
}

export async function fetchMyReferrals(userId: string): Promise<Referral[]> {
  const { data, error } = await supabase
    .from('referrals')
    .select('*, referred:profiles!referrals_referred_id_fkey(full_name)')
    .eq('referrer_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Referral[]
}

export async function fetchMyBenefits(userId: string): Promise<UserBenefit[]> {
  const { data, error } = await supabase
    .from('user_benefits')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as UserBenefit[]
}

export async function getActiveBenefit(userId: string, type: BenefitType): Promise<UserBenefit | null> {
  const { data, error } = await supabase
    .from('user_benefits')
    .select('*')
    .eq('user_id', userId)
    .eq('type', type)
    .eq('status', 'available')
    .gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data as UserBenefit | null) ?? null
}

export type BenefitState = 'available' | 'used' | 'expired'

export function benefitState(benefit: UserBenefit): BenefitState {
  if (benefit.status === 'used') return 'used'
  return new Date(benefit.expires_at) > new Date() ? 'available' : 'expired'
}

export function benefitTitle(benefit: Pick<UserBenefit, 'type' | 'percent'>): string {
  return benefit.type === 'commission_waiver'
    ? 'un trabajo sin comisión'
    : `${Number(benefit.percent)}% de descuento en un trabajo`
}

export function clientDiscountFor(
  amount: number,
  benefit: Pick<UserBenefit, 'percent' | 'max_amount'>,
  commission = Infinity
): number {
  return Math.min(Math.round(amount * Number(benefit.percent)) / 100, Number(benefit.max_amount), commission)
}

export function commissionWaivedFor(fee: number, benefit: Pick<UserBenefit, 'percent' | 'max_amount'>): number {
  return Math.min(Math.round(fee * Number(benefit.percent)) / 100, Number(benefit.max_amount))
}
