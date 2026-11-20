import { supabase } from '@/lib/supabase'

export interface MetricsWeek {
  inicio: string
  enviados: number
  contratados: number
}

export interface ProMetrics {
  enviados: number
  contratados: number
  enviados_antes: number | null
  terminados: number
  en_curso: number
  cobrado: number
  cobros: number
  respuesta_horas: number | null
  directos: number
  favoritos: number
  semanas: MetricsWeek[]
}

export async function fetchProMetrics(days: number | null): Promise<ProMetrics> {
  const { data, error } = await supabase.rpc('my_pro_metrics', { p_days: days })
  if (error) throw new Error(error.message)
  return data as ProMetrics
}
