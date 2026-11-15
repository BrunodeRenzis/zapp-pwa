import { supabase } from '@/lib/supabase'
import { usableServices } from '@/modules/profiles/utils/planCategories'

export interface Rubro {
  id: string
  name: string
}

interface ServiceRow {
  category_id: string
  created_at: string | null
  category: { name: string | null } | null
}

export async function fetchMyRubros(userId: string, isPremium: boolean): Promise<Rubro[]> {
  const { data, error } = await supabase
    .from('professional_services')
    .select('category_id, created_at, category:service_categories(name)')
    .eq('professional_id', userId)
  if (error) {
    console.error('No se pudieron cargar tus rubros:', error)
    return []
  }
  return usableServices(data as unknown as ServiceRow[], isPremium)
    .map(s => ({ id: s.category_id, name: s.category?.name || 'Rubro' }))
}

export function rubroFilterOptions(mine: Rubro[], fromItems: Rubro[]): Rubro[] {
  const options = new Map(mine.map(r => [r.id, r]))
  for (const r of fromItems) if (!options.has(r.id)) options.set(r.id, r)
  return [...options.values()]
}
