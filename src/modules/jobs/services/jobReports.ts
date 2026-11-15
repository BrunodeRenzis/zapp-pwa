import { supabase } from '@/lib/supabase'

export interface JobReport {
  mine: boolean
  reason: string
  description: string | null
  created_at: string
}

export async function fetchJobReports(jobId: string): Promise<JobReport[]> {
  const { data, error } = await supabase.rpc('job_reports_for_me', { p_job_id: jobId })
  if (error) return []
  return (data ?? []) as JobReport[]
}
