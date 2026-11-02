import { supabase } from '@/lib/supabase'

export interface JobReport {
  /** true: la hizo quien está logueado · false: se la hicieron */
  mine: boolean
  reason: string
  description: string | null
  created_at: string
}

/**
 * Denuncias de un trabajo que hizo o que le hicieron quien está logueado
 * (supabase/sql/14_denuncias_del_trabajo.sql). Sin ese script, devuelve [].
 */
export async function fetchJobReports(jobId: string): Promise<JobReport[]> {
  const { data, error } = await supabase.rpc('job_reports_for_me', { p_job_id: jobId })
  if (error) return []
  return (data ?? []) as JobReport[]
}
