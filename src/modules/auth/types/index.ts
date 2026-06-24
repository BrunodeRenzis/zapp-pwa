import type { UserRole } from '@/types/database'

export interface LoginForm {
  email: string
  password: string
}

export interface RegisterBaseForm {
  role: UserRole
  full_name: string
  email: string
  password: string
  password_confirm: string
  dni: string
  phone: string
}

export interface RegisterLocationForm {
  city: string
  province: string
  address: string
  latitude: number | null
  longitude: number | null
}

export interface RegisterProfessionalForm {
  professional_title: string
  category_ids: string[]
  description: string
  license_file: File | null
}

export interface RegisterWizardState {
  step: number
  base: RegisterBaseForm
  location: RegisterLocationForm
  professional: RegisterProfessionalForm
}
