import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
import { getLatestJobPayment, refundJobPayment } from '@/modules/jobs/services/jobPayments'
import type { Job, ServiceCategory } from '@/types/database'

export const useJobsStore = defineStore('jobs', () => {
  const jobs = ref<Job[]>([])
  const currentJob = ref<Job | null>(null)
  const categories = ref<ServiceCategory[]>([])
  const loading = ref(false)

  async function fetchCategories() {
    const { data } = await supabase
      .from('service_categories')
      .select('*')
      .eq('is_active', true)
      .order('name')
    categories.value = data ?? []
  }

  // Presupuestos sin responder de profesionales bloqueados por el backoffice: no se muestran
  // (el cliente no puede elegirlos). Los aceptados o pagados quedan: son parte del historial.
  function withoutBlockedQuotes(job: Job): Job {
    if (!job.quotes) return job
    return { ...job, quotes: job.quotes.filter(q => !(q.status === 'pending' && q.professional?.is_blocked)) }
  }

  // silent: recarga sin activar `loading` (actualización automática, sin spinner)
  interface FetchOptions { silent?: boolean }

  async function fetchClientJobs(clientId: string, { silent = false }: FetchOptions = {}) {
    if (!silent) loading.value = true
    try {
      const { data, error } = await supabase
        .from('jobs')
        // Presupuestos con monto y profesional: la tarjeta muestra "desde $X" y,
        // una vez elegido, quién hace el trabajo y cuánto se paga
        .select('*, category:service_categories(*), quotes:job_quotes!job_quotes_job_id_fkey(id, status, amount, professional_id, professional:profiles!job_quotes_professional_id_fkey(full_name, avatar_url, rating_avg, rating_count, is_blocked))')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })
      if (error) throw error
      jobs.value = ((data as Job[]) ?? []).map(withoutBlockedQuotes)
    } catch (err) {
      console.error('No se pudieron cargar los trabajos del cliente:', err)
      if (!silent) jobs.value = []
    } finally {
      if (!silent) loading.value = false
    }
  }

  async function fetchProfessionalFeed(categoryIds: string[], { silent = false }: FetchOptions = {}) {
    if (!categoryIds.length) { jobs.value = []; return }
    if (!silent) loading.value = true
    try {
      const { data, error } = await supabase
        .from('jobs')
        // Sin los trabajos de clientes bloqueados por el backoffice
        .select('*, category:service_categories(*), client:profiles!jobs_client_id_fkey!inner(full_name, city, rating_avg, rating_count, avatar_url, is_blocked), quotes:job_quotes!job_quotes_job_id_fkey(id, status, professional_id)')
        .eq('client.is_blocked', false)
        .in('category_id', categoryIds)
        .in('status', ['open', 'quoted'])
        .eq('is_direct', false)
        .order('created_at', { ascending: false })
      if (error) throw error
      jobs.value = (data as Job[]) ?? []
    } catch (err) {
      console.error('No se pudieron cargar los trabajos disponibles para el profesional:', err)
      if (!silent) jobs.value = []
    } finally {
      if (!silent) loading.value = false
    }
  }

  // Solicitudes directas asignadas a un profesional. Incluye sus presupuestos
  // para que la vista pueda ocultar las que ya respondió.
  async function fetchDirectRequests(professionalId: string) {
    const { data } = await supabase
      .from('jobs')
      .select('*, category:service_categories(*), client:profiles!jobs_client_id_fkey!inner(full_name, city, rating_avg, rating_count, avatar_url, is_blocked), quotes:job_quotes!job_quotes_job_id_fkey(id, status, professional_id)')
      .eq('client.is_blocked', false)
      .eq('is_direct', true)
      .eq('selected_professional_id', professionalId)
      .in('status', ['open', 'quoted'])
      .order('created_at', { ascending: false })
    return (data as Job[]) ?? []
  }

  // Crear solicitud directa (privada, pre-asignada a un profesional)
  async function createDirectRequest(payload: {
    client_id: string
    professional_id: string
    category_id: string
    description: string
    urgency: Job['urgency']
    city: string | null
    province: string | null
    address: string | null
    latitude: number | null
    longitude: number | null
    photos: string[]
    title: string
  }) {
    const { data, error } = await supabase.from('jobs').insert({
      client_id: payload.client_id,
      selected_professional_id: payload.professional_id,
      category_id: payload.category_id,
      title: payload.title,
      description: payload.description,
      urgency: payload.urgency,
      city: payload.city,
      province: payload.province,
      address: payload.address,
      latitude: payload.latitude,
      longitude: payload.longitude,
      photos: payload.photos,
      is_direct: true
    }).select().single()
    if (error) throw new Error(error.message)
    return data as Job
  }

  async function fetchJob(id: string, { silent = false }: FetchOptions = {}) {
    if (!silent) loading.value = true
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select(`
        *,
        category:service_categories(*),
        client:profiles!jobs_client_id_fkey(id, full_name, city, rating_avg, rating_count, avatar_url),
        quotes:job_quotes!job_quotes_job_id_fkey(*, professional:profiles!job_quotes_professional_id_fkey(id, full_name, rating_avg, rating_count, professional_title, avatar_url, boosted_until, latitude, longitude, is_premium, is_blocked))
      `)
        .eq('id', id)
        .single()
      if (error) throw error
      currentJob.value = withoutBlockedQuotes(data as Job)
    } catch (err) {
      console.error('No se pudo cargar el trabajo:', err)
      // En una recarga silenciosa (ej. sin conexión) se conserva lo que ya se ve
      if (!silent) currentJob.value = null
    } finally {
      if (!silent) loading.value = false
    }
    return currentJob.value
  }

  async function createJob(payload: Omit<Job, 'id' | 'status' | 'selected_professional_id' | 'accepted_quote_id' | 'cancelled_by' | 'cancellation_reason' | 'is_direct' | 'completion_photos' | 'completion_message' | 'created_at' | 'updated_at' | 'category' | 'client' | 'quotes'>) {
    const { data, error } = await supabase.from('jobs').insert(payload).select().single()
    if (error) throw new Error(error.message)
    jobs.value.unshift(data as Job)
    return data as Job
  }

  async function cancelJob(id: string, reason: string, cancelledBy: string): Promise<{ refunded: boolean }> {
    const { data, error } = await supabase
      .from('jobs')
      .update({ status: 'cancelled', cancelled_by: cancelledBy, cancellation_reason: reason })
      .eq('id', id)
      .select('id')
    if (error) throw new Error(error.message)
    // Si RLS bloquea el update, no devuelve filas: avisamos en vez de simular éxito
    if (!data || data.length === 0) {
      throw new Error('No se pudo cancelar el trabajo. Verificá tus permisos o reintentá.')
    }
    if (currentJob.value?.id === id) currentJob.value.status = 'cancelled'

    // Si el trabajo estaba pagado (plata en garantía), se reembolsa por MercadoPago.
    // La cancelación ya quedó hecha: un fallo acá no la revierte, solo se registra.
    try {
      const payment = await getLatestJobPayment(id)
      if (payment?.status !== 'approved') return { refunded: false }
      return { refunded: await refundJobPayment(id) }
    } catch (e) {
      console.error('El trabajo se canceló, pero no se pudo reembolsar el pago:', e)
      return { refunded: false }
    }
  }

  // Trabajos finalizados por el profesional que todavía NO están publicados en su galería.
  // Mientras haya alguno, no puede tomar un trabajo nuevo.
  async function unpublishedCompletedCount(professionalId: string): Promise<number> {
    const { data: completed } = await supabase
      .from('jobs')
      .select('id')
      .eq('selected_professional_id', professionalId)
      .eq('status', 'completed')
    if (!completed?.length) return 0
    const { data: published } = await supabase
      .from('portfolio_items')
      .select('job_id')
      .eq('professional_id', professionalId)
    const pub = new Set((published ?? []).map((p: { job_id: string }) => p.job_id))
    return (completed as { id: string }[]).filter(c => !pub.has(c.id)).length
  }

  // Presupuestos pendientes por trabajo, de TODOS los profesionales. Un profesional
  // solo puede leer sus propios presupuestos (RLS), así que el conteo lo hace el
  // servidor (función job_quote_counts). Si falla, devuelve {} y la vista usa lo visible.
  async function quoteCounts(jobIds: string[]): Promise<Record<string, number>> {
    if (!jobIds.length) return {}
    const { data, error } = await supabase.rpc('job_quote_counts', { p_job_ids: jobIds })
    if (error) {
      console.error('No se pudieron contar los presupuestos:', error)
      return {}
    }
    const counts: Record<string, number> = {}
    for (const row of (data ?? []) as { job_id: string; quotes_count: number }[]) {
      counts[row.job_id] = row.quotes_count
    }
    return counts
  }

  // Trabajos en curso de un profesional: cuentan para el límite de su plan.
  // No cuenta los que ya finalizó (subió las fotos) y solo esperan que el
  // cliente confirme: si el cliente tarda, no tiene por qué frenarlo.
  async function activeJobsCount(professionalId: string): Promise<number> {
    const { data } = await supabase
      .from('jobs')
      .select('status, completion_photos')
      .eq('selected_professional_id', professionalId)
      .in('status', ['accepted', 'in_progress'])
    return ((data ?? []) as Pick<Job, 'status' | 'completion_photos'>[])
      .filter(j => j.status === 'accepted' || !j.completion_photos?.length)
      .length
  }

  // ¿El usuario ya denunció a la contraparte? (causa requerida para cancelar en proceso)
  async function hasReportedCounterpart(reporterId: string, reportedId: string): Promise<boolean> {
    const { data } = await supabase
      .from('reports')
      .select('id')
      .eq('reporter_id', reporterId)
      .eq('reported_id', reportedId)
      .limit(1)
    return !!data && data.length > 0
  }

  return { jobs, currentJob, categories, loading, fetchCategories, fetchClientJobs, fetchProfessionalFeed, fetchDirectRequests, fetchJob, createJob, createDirectRequest, cancelJob, hasReportedCounterpart, unpublishedCompletedCount, activeJobsCount, quoteCounts }
})
