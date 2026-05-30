import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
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

  async function fetchClientJobs(clientId: string) {
    loading.value = true
    const { data } = await supabase
      .from('jobs')
      .select('*, category:service_categories(*)')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
    jobs.value = (data as Job[]) ?? []
    loading.value = false
  }

  async function fetchProfessionalFeed(categoryIds: string[]) {
    if (!categoryIds.length) { jobs.value = []; return }
    loading.value = true
    const { data } = await supabase
      .from('jobs')
      .select('*, category:service_categories(*), client:profiles!jobs_client_id_fkey(full_name, city, rating_avg)')
      .in('category_id', categoryIds)
      .in('status', ['open', 'quoted'])
      .order('created_at', { ascending: false })
    jobs.value = (data as Job[]) ?? []
    loading.value = false
  }

  async function fetchJob(id: string) {
    loading.value = true
    const { data } = await supabase
      .from('jobs')
      .select(`
        *,
        category:service_categories(*),
        client:profiles!jobs_client_id_fkey(id, full_name, city, rating_avg, avatar_url),
        quotes:job_quotes!job_quotes_job_id_fkey(*, professional:profiles!job_quotes_professional_id_fkey(id, full_name, rating_avg, rating_count, professional_title, avatar_url, boosted_until))
      `)
      .eq('id', id)
      .single()
    currentJob.value = data as Job
    loading.value = false
    return currentJob.value
  }

  async function createJob(payload: Omit<Job, 'id' | 'status' | 'selected_professional_id' | 'accepted_quote_id' | 'cancelled_by' | 'cancellation_reason' | 'created_at' | 'updated_at' | 'category' | 'client' | 'quotes'>) {
    const { data, error } = await supabase.from('jobs').insert(payload).select().single()
    if (error) throw new Error(error.message)
    jobs.value.unshift(data as Job)
    return data as Job
  }

  async function cancelJob(id: string, reason: string, cancelledBy: string) {
    const { error } = await supabase
      .from('jobs')
      .update({ status: 'cancelled', cancelled_by: cancelledBy, cancellation_reason: reason })
      .eq('id', id)
    if (error) throw new Error(error.message)
    if (currentJob.value?.id === id) currentJob.value.status = 'cancelled'
  }

  return { jobs, currentJob, categories, loading, fetchCategories, fetchClientJobs, fetchProfessionalFeed, fetchJob, createJob, cancelJob }
})
