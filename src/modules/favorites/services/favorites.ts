import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/database'
import { usableServices } from '@/modules/profiles/utils/planCategories'

// Datos de un profesional que se muestran en las tarjetas de búsqueda y favoritos
export type ProfessionalSummary = Pick<
  Profile,
  'id' | 'full_name' | 'avatar_url' | 'professional_title' | 'is_premium' | 'rating_avg' | 'rating_count' | 'city' | 'is_verified' | 'is_blocked'
> & {
  // Rubros que ofrece (los chips de la tarjeta)
  services?: { created_at?: string | null; category?: { id: string; name: string } | null }[]
}

const PRO_FIELDS = 'id, full_name, avatar_url, professional_title, is_premium, rating_avg, rating_count, city, is_verified, is_blocked, services:professional_services(created_at, category:service_categories(id, name))'

// Sin Premium, solo su rubro principal (igual que en Buscar)
function withUsableServices(p: ProfessionalSummary): ProfessionalSummary {
  return { ...p, services: usableServices(p.services, p.is_premium) }
}

/** Favoritos del cliente, del último guardado al primero. */
export async function fetchFavoriteProfessionals(clientId: string): Promise<ProfessionalSummary[]> {
  const { data, error } = await supabase
    .from('favorite_professionals')
    .select(`created_at, professional:profiles!favorite_professionals_professional_id_fkey(${PRO_FIELDS})`)
    .eq('client_id', clientId)
    .order('created_at', { ascending: false })
  if (error) throw error
  // La relación es muchos-a-uno (llega un objeto), pero los tipos de supabase-js
  // la infieren como lista: se aceptan las dos formas.
  type Row = { professional: ProfessionalSummary | ProfessionalSummary[] | null }
  return ((data ?? []) as unknown as Row[])
    .map(r => (Array.isArray(r.professional) ? r.professional[0] : r.professional))
    // Los bloqueados por el backoffice no se muestran
    .filter((p): p is ProfessionalSummary => !!p && !p.is_blocked)
    .map(withUsableServices)
}

/** Profesionales con los que el cliente terminó un trabajo, del más reciente al más viejo. */
export async function fetchWorkedWithProfessionals(clientId: string): Promise<ProfessionalSummary[]> {
  const { data: jobs, error } = await supabase
    .from('jobs')
    .select('selected_professional_id')
    .eq('client_id', clientId)
    .eq('status', 'completed')
    .not('selected_professional_id', 'is', null)
    .order('updated_at', { ascending: false })
  if (error) throw error

  const ids = [...new Set((jobs ?? []).map((j: { selected_professional_id: string }) => j.selected_professional_id))]
  if (!ids.length) return []

  const { data: pros, error: prosError } = await supabase
    .from('profiles')
    .select(PRO_FIELDS)
    .in('id', ids)
  if (prosError) throw prosError

  const byId = new Map(((pros ?? []) as unknown as ProfessionalSummary[]).map(p => [p.id, p]))
  return ids.map(id => byId.get(id)).filter((p): p is ProfessionalSummary => !!p && !p.is_blocked).map(withUsableServices)
}
