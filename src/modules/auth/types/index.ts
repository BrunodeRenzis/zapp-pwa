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
  category_ids: string[]
  accreditation_type: string
  accreditation_type_other: string
  issuing_institution: string
  issuing_institution_other?: string
  professional_title: string
  registration_number: string
  professional_category_number: string
  issuing_date: string
  expiration_date: string
  verification_link: string
  license_file: File | null
  description: string
}

export interface RegisterWizardState {
  step: number
  base: RegisterBaseForm
  location: RegisterLocationForm
  professional: RegisterProfessionalForm
}


// null value in column "professional_title" of relation "certifications" violates not-null constraint