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

export const URGENCY_OPTIONS = [
  { value: 'urgente', label: '🔴 Urgente (hoy o mañana)' },
  { value: 'esta_semana', label: '🟡 Esta semana' },
  { value: 'flexible', label: '🟢 Sin urgencia' }
] as const
