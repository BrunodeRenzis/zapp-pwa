import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Profile, Plan } from '@/types/database'

const FREE_PLAN: Pick<Plan, 'max_active_jobs' | 'max_professional_categories' | 'removes_ads' | 'includes_boost' | 'allows_urgency' | 'max_client_conversations'> = {
  max_active_jobs: 2,
  max_professional_categories: 1,
  removes_ads: false,
  includes_boost: false,
  allows_urgency: false,
  max_client_conversations: 5
}

export const useAuthStore = defineStore('auth', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const user = ref<any>(null)
  const profile = ref<Profile | null>(null)
  const currentPlan = ref<Plan | null>(null)
  const initialized = ref(false)
  const loading = ref(false)

  const isAuthenticated = computed(() => !!user.value)
  const isClient = computed(() => profile.value?.role === 'client')
  const isProfessional = computed(() => profile.value?.role === 'professional')
  const dashboardRoute = computed(() =>
    profile.value?.role === 'professional' ? '/professional/feed' : '/client/jobs'
  )
  const planLimits = computed(() => ({
    ...FREE_PLAN,
    ...(currentPlan.value ? {
      max_active_jobs: currentPlan.value.max_active_jobs,
      max_professional_categories: currentPlan.value.max_professional_categories,
      removes_ads: currentPlan.value.removes_ads,
      includes_boost: currentPlan.value.includes_boost,
      allows_urgency: currentPlan.value.allows_urgency,
      max_client_conversations: currentPlan.value.max_client_conversations
    } : {})
  }))
  const isPremium = computed(() => !!currentPlan.value && currentPlan.value.price > 0)

  async function init() {
    const { data: { session } } = await supabase.auth.getSession()
    user.value = session?.user ?? null
    if (user.value) await Promise.all([fetchProfile(), fetchPlan()])

    supabase.auth.onAuthStateChange(async (_event: string, session: { user: unknown } | null) => {
      user.value = (session as any)?.user ?? null
      if (user.value) {
        await Promise.all([fetchProfile(), fetchPlan()])
      } else {
        profile.value = null
        currentPlan.value = null
      }
    })

    initialized.value = true
  }

  async function fetchProfile() {
    if (!user.value) return
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.value.id)
      .maybeSingle()
    profile.value = data as Profile
  }

  async function fetchPlan() {
    if (!user.value) return
    const { data } = await supabase
      .from('user_subscriptions')
      .select('*, plan:plans(*)')
      .eq('user_id', user.value.id)
      .eq('status', 'active')
      .maybeSingle()
    currentPlan.value = (data as any)?.plan ?? null
  }

  async function login(email: string, password: string) {
    loading.value = true
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    await supabase.auth.signOut()
    user.value = null
    profile.value = null
    currentPlan.value = null
  }

  return {
    user, profile, currentPlan, initialized, loading,
    isAuthenticated, isClient, isProfessional, dashboardRoute,
    planLimits, isPremium,
    init, login, logout, fetchProfile, fetchPlan
  }
})
