import { FREE_PLAN } from '@/modules/auth/store/auth.store'

interface ServiceRow {
  created_at?: string | null
}

export function usableServices<S extends ServiceRow>(
  services: S[] | null | undefined,
  isPremium: boolean | null | undefined
): S[] {
  const sorted = [...(services ?? [])].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  return isPremium ? sorted : sorted.slice(0, FREE_PLAN.max_professional_categories)
}
