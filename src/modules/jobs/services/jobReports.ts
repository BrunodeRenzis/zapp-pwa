import { supabase } from '@/lib/supabase'
import type { Tone } from '@/shared/utils/tones'

export const RESPUESTA_PROFESIONAL = 'Respuesta a la denuncia del cliente'
const CANCELADO_POR_DENUNCIA = 'Cancelado por el equipo de Zapp al resolver una denuncia'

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

export type ReportRole = 'client' | 'professional'

export interface MyReport {
  id: string
  job_id: string | null
  reason: string
  status: 'pending' | 'under_review' | 'resolved' | 'resolved_blocked' | 'resolved_dismissed'
  created_at: string
  job: {
    id: string
    title: string
    status: string
    cancellation_reason: string | null
    payments: { status: string; released_at: string | null }[]
  } | null
}

export async function fetchMyReports(userId: string, jobId?: string): Promise<MyReport[]> {
  let query = supabase
    .from('reports')
    .select('id, job_id, reason, status, created_at, job:jobs!reports_job_id_fkey(id, title, status, cancellation_reason, payments:job_payments(status, released_at))')
    .eq('reporter_id', userId)
    .neq('reason', RESPUESTA_PROFESIONAL)
    .order('created_at', { ascending: false })
  if (jobId) query = query.eq('job_id', jobId)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as MyReport[]
}

export interface ReportStatusInfo {
  label: string
  tone: Tone
  text: string
}

export function reportStatus(report: MyReport, role: ReportRole): ReportStatusInfo {
  const job = report.job
  const isClient = role === 'client'
  const heldPayment = isClient && job?.status === 'in_progress' && job.payments.some(p => p.status === 'approved')
  const whileWaiting = [
    isClient ? 'El profesional puede contar su versión antes de que decidamos.' : '',
    heldPayment ? 'Mientras tanto, el pago queda retenido y no se libera solo.' : '',
    'Te avisamos cuando la resolvamos.'
  ].filter(Boolean).join(' ')

  switch (report.status) {
    case 'pending':
      return { label: 'Enviada', tone: 'amarillo', text: `Recibimos tu denuncia y el equipo de Zapp la va a revisar. ${whileWaiting}` }
    case 'under_review':
      return { label: 'En revisión', tone: 'amarillo', text: `El equipo de Zapp está revisando lo que pasó. ${whileWaiting}` }
    case 'resolved_blocked':
      return {
        label: 'Resuelta',
        tone: 'verde',
        text: 'Revisamos lo que pasó, confirmamos el problema y suspendimos la cuenta denunciada. Gracias por avisarnos.'
      }
    case 'resolved_dismissed':
      return {
        label: 'Cerrada',
        tone: 'neutral',
        text: 'Revisamos lo que contaste y la información del trabajo, y no encontramos pruebas suficientes para tomar medidas, así que la cerramos sin cambios.'
      }
  }

  if (job?.status === 'cancelled' && job.cancellation_reason === CANCELADO_POR_DENUNCIA) {
    return {
      label: 'Resuelta',
      tone: 'verde',
      text: isClient
        ? 'Revisamos lo que pasó y te dimos la razón: cancelamos el trabajo y te devolvemos el pago por MercadoPago. Según tu medio de pago, puede tardar unos días en verse.'
        : 'Revisamos lo que pasó y cancelamos el trabajo. El pago se le devolvió al cliente, así que este trabajo no suma a tus ganancias.'
    }
  }
  const releasedAfter = job?.status === 'completed' && job.payments.some(p => p.released_at && p.released_at >= report.created_at)
  if (releasedAfter) {
    return {
      label: 'Resuelta',
      tone: 'verde',
      text: isClient
        ? 'Revisamos lo que contaste y la información del trabajo, y consideramos que se hizo como se acordó. Por eso le liberamos el pago al profesional.'
        : 'Revisamos lo que pasó y te liberamos el pago: ya está disponible en Mis ganancias.'
    }
  }
  return {
    label: 'Resuelta',
    tone: 'verde',
    text: 'Revisamos lo que contaste y tomamos las medidas que correspondían. Gracias por avisarnos: nos ayuda a que Zapp sea más seguro.'
  }
}
