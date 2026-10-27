import type { JobUrgency } from '@/types/database'

export interface CreateJobForm {
  category_id: string
  title: string
  description: string
  urgency: JobUrgency
  city: string
  province: string
  address: string
  latitude: number | null
  longitude: number | null
}
