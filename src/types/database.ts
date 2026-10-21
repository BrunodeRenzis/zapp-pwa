// ─── Enums ───────────────────────────────────────────────────────────────────

export type UserRole = 'client' | 'professional'
export type JobStatus = 'open' | 'quoted' | 'accepted' | 'in_progress' | 'completed' | 'cancelled'
export type QuoteStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn'
export type SubscriptionStatus = 'active' | 'inactive' | 'cancelled' | 'expired'
export type JobUrgency = 'urgente' | 'esta_semana' | 'flexible'
// pending: preferencia creada · approved: pagado, en garantía ·
// released: liberado al profesional · refunded: reembolsado al cliente
export type JobPaymentStatus = 'pending' | 'approved' | 'released' | 'refunded'
export type WithdrawalStatus = 'requested' | 'paid' | 'rejected'
// Referidos: client_discount = % off en un trabajo · commission_waiver = trabajo sin comisión
export type BenefitType = 'client_discount' | 'commission_waiver'
export type ReferralStatus = 'pending' | 'completed'

// ─── Entities ────────────────────────────────────────────────────────────────

export interface Profile {
  id: string
  role: UserRole
  full_name: string
  email: string
  phone: string | null
  avatar_url: string | null
  description: string | null
  address: string | null
  city: string | null
  province: string | null
  latitude: number | null
  longitude: number | null
  rating_avg: number
  rating_count: number
  cancelled_jobs_count: number
  professional_title: string | null
  professional_gallery: string[] | null
  license_url: string | null
  has_ads: boolean | null
  boosted_until: string | null
  is_active: boolean
  is_premium: boolean
  is_blocked: boolean
  block_reason: string | null
  blocked_at: string | null
  blocked_by: string | null
  last_seen_at: string | null
  // NOTE: Add `dni varchar` column to profiles table in Supabase
  dni: string | null
  created_at: string
  updated_at: string
  is_verified: boolean
}

export interface ServiceCategory {
  id: string
  name: string
  description: string | null
  is_active: boolean
  created_at: string
}

export interface Job {
  id: string
  client_id: string
  category_id: string
  title: string
  description: string
  urgency: JobUrgency
  address: string | null
  city: string | null
  province: string | null
  latitude: number | null
  longitude: number | null
  status: JobStatus
  selected_professional_id: string | null
  accepted_quote_id: string | null
  cancelled_by: string | null
  cancellation_reason: string | null
  photos: string[]
  is_direct: boolean
  completion_photos: string[]
  completion_message: string | null
  created_at: string
  updated_at: string
  // Joined
  category?: ServiceCategory
  client?: Profile
  quotes?: JobQuote[]
}

export interface JobQuote {
  id: string
  job_id: string
  professional_id: string
  amount: number
  message: string | null
  estimated_start_date: string | null
  estimated_duration: string | null
  status: QuoteStatus
  created_at: string
  updated_at: string
  // Joined
  professional?: Profile
  job?: Job
}

export interface Conversation {
  id: string
  job_id: string
  client_id: string
  professional_id: string
  created_at: string
  // Joined
  job?: Job
  client?: Profile
  professional?: Profile
  last_message?: Message
  unread_count?: number
}

export interface Message {
  id: string
  conversation_id: string
  sender_id: string
  body: string
  is_read: boolean
  created_at: string
}

export interface Review {
  id: string
  job_id: string
  reviewer_id: string
  reviewed_id: string
  rating: number
  comment: string | null
  created_at: string
}

export interface ProfessionalService {
  id: string
  professional_id: string
  category_id: string
  created_at: string
  category?: ServiceCategory
}

export interface Plan {
  id: string
  name: string
  description: string | null
  price: number
  max_client_conversations: number
  max_professional_categories: number
  max_active_jobs: number
  removes_ads: boolean
  includes_boost: boolean
  allows_urgency: boolean
  is_active: boolean
  features: string[]
}

export interface PlatformSettings {
  id: string
  platform_fee_percent: number
  updated_at: string
  updated_by: string | null
}

export interface ProfessionalObjective {
  id: string
  title: string
  description: string | null
  category_id: string | null
  target_jobs_count: number
  target_min_rating: number
  reward_type: 'premium_week' | 'boost_week' | 'custom'
  reward_days: number
  reward_description: string | null
  is_active: boolean
  week_start: string
  week_end: string
  created_at: string
}

export interface ObjectiveProgress {
  id: string
  professional_id: string
  objective_id: string
  completed_jobs: number
  current_avg_rating: number
  is_completed: boolean
  reward_granted: boolean
  updated_at: string
  created_at: string
  objective?: ProfessionalObjective
}

export interface UserSubscription {
  id: string
  user_id: string
  plan_id: string
  status: SubscriptionStatus
  starts_at: string
  ends_at: string | null
  created_at: string
}

export interface JobPayment {
  id: string
  job_id: string
  quote_id: string
  client_id: string
  professional_id: string
  amount: number
  discount_amount: number
  amount_paid: number
  platform_fee: number
  professional_net: number
  status: JobPaymentStatus
  mp_preference_id: string | null
  mp_payment_id: string | null
  mp_payment_type: string | null
  client_benefit_id: string | null
  pro_benefit_id: string | null
  created_at: string
  approved_at: string | null
  released_at: string | null
  refunded_at: string | null
}

export interface Referral {
  id: string
  referrer_id: string
  referred_id: string
  status: ReferralStatus
  qualifying_job_id: string | null
  created_at: string
  completed_at: string | null
  // Joined
  referred?: { full_name: string } | null
}

export interface UserBenefit {
  id: string
  user_id: string
  referral_id: string | null
  type: BenefitType
  reason: 'welcome' | 'referral_reward'
  percent: number
  max_amount: number
  status: 'available' | 'used'
  expires_at: string
  used_on_job_id: string | null
  used_at: string | null
  created_at: string
}

export interface WithdrawalRequest {
  id: string
  professional_id: string
  amount: number
  destination: string
  status: WithdrawalStatus
  created_at: string
  paid_at: string | null
}

export interface FavoriteProfessional {
  client_id: string
  professional_id: string
  created_at: string
}

export interface PortfolioItem {
  id: string
  professional_id: string
  job_id: string | null
  before_photos: string[]
  after_photos: string[]
  is_visible: boolean
  created_at: string
  // Joined
  job?: {
    id: string
    title: string
    category?: { name: string }
    client?: { full_name: string }
  }
  review?: {
    rating: number
    comment: string | null
  } | null
}

export interface Certifications { 
  id: string,
  professional_id: string,
  category_id: string,
  accreditation_type: string,
  accreditation_type_other: string | null,
  issuing_institution: string,
  issuing_institution_other: string | null,
  professional_title: string,
  registration_number: string | null,
  professional_category_number: string | null,
  issuing_date: string | null,
  expiration_date: string | null,
  verification_link: string | null,
  description: string | null,
  license_url: string,
  is_active: boolean,
  is_checked: boolean,
  is_expired: boolean,
  created_at: string,
  updated_at: string,
}

// ─── Supabase Database type ───────────────────────────────────────────────────

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: Omit<Profile, 'rating_avg' | 'rating_count' | 'cancelled_jobs_count' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Profile, 'id' | 'created_at'>>
      }
      service_categories: {
        Row: ServiceCategory
        Insert: Omit<ServiceCategory, 'id' | 'created_at'>
        Update: Partial<Omit<ServiceCategory, 'id' | 'created_at'>>
      }
      jobs: {
        Row: Job
        Insert: Omit<Job, 'id' | 'status' | 'selected_professional_id' | 'accepted_quote_id' | 'cancelled_by' | 'cancellation_reason' | 'created_at' | 'updated_at' | 'category' | 'client' | 'quotes'>
        Update: Partial<Omit<Job, 'id' | 'created_at' | 'category' | 'client' | 'quotes'>>
      }
      job_quotes: {
        Row: JobQuote
        Insert: Omit<JobQuote, 'id' | 'status' | 'created_at' | 'updated_at' | 'professional' | 'job'>
        Update: Partial<Omit<JobQuote, 'id' | 'created_at' | 'professional' | 'job'>>
      }
      conversations: {
        Row: Conversation
        Insert: Omit<Conversation, 'id' | 'created_at' | 'job' | 'client' | 'professional' | 'last_message' | 'unread_count'>
        Update: Partial<Omit<Conversation, 'id' | 'created_at'>>
      }
      messages: {
        Row: Message
        Insert: Omit<Message, 'id' | 'is_read' | 'created_at'>
        Update: Partial<Omit<Message, 'id' | 'created_at'>>
      }
      reviews: {
        Row: Review
        Insert: Omit<Review, 'id' | 'created_at'>
        Update: Partial<Omit<Review, 'id' | 'created_at'>>
      }
      professional_services: {
        Row: ProfessionalService
        Insert: Omit<ProfessionalService, 'id' | 'created_at' | 'category'>
        Update: Partial<Omit<ProfessionalService, 'id' | 'created_at'>>
      }
      plans: {
        Row: Plan
        Insert: Omit<Plan, 'id'>
        Update: Partial<Plan>
      }
      user_subscriptions: {
        Row: UserSubscription
        Insert: Omit<UserSubscription, 'id' | 'created_at'>
        Update: Partial<Omit<UserSubscription, 'id' | 'created_at'>>
      }
      job_payments: {
        Row: JobPayment
        Insert: Omit<JobPayment, 'id' | 'created_at'>
        Update: Partial<Omit<JobPayment, 'id' | 'created_at'>>
      }
      withdrawal_requests: {
        Row: WithdrawalRequest
        Insert: Omit<WithdrawalRequest, 'id' | 'created_at' | 'status' | 'paid_at'>
        Update: Partial<Omit<WithdrawalRequest, 'id' | 'created_at'>>
      }
      referrals: {
        Row: Referral
        Insert: never
        Update: never
      }
      user_benefits: {
        Row: UserBenefit
        Insert: never
        Update: never
      }
      favorite_professionals: {
        Row: FavoriteProfessional
        Insert: Omit<FavoriteProfessional, 'created_at'>
        Update: never
      }
      portfolio_items: {
        Row: PortfolioItem
        Insert: Omit<PortfolioItem, 'id' | 'created_at' | 'job' | 'review'>
        Update: Partial<Omit<PortfolioItem, 'id' | 'created_at' | 'job' | 'review'>>
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: {
      user_role: UserRole
      job_status: JobStatus
      quote_status: QuoteStatus
      subscription_status: SubscriptionStatus
    }
  }
}
