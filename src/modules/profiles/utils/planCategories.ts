import { FREE_PLAN } from '@/modules/auth/store/auth.store'

// Rubros que un profesional puede usar según su plan. Sin Premium, solo el
// principal (el primero que cargó), aunque tenga más guardados de cuando era
// Premium: los demás quedan pausados (no aparecen en Buscar, en su perfil ni en
// su Inicio) hasta que vuelva a Premium. Ordena por fecha de carga.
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
