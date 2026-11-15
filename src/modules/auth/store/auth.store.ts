import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Profile, Plan, UserSubscription } from '@/types/database'

export type SubscriptionWithPlan = UserSubscription & { plan: Plan | null }

function isSubscriptionValid(sub: SubscriptionWithPlan | null): boolean {
  return !!sub &&
    (sub.status === 'active' || sub.status === 'cancelled') &&
    !!sub.ends_at && new Date(sub.ends_at) > new Date()
}

type PlanLimits = Pick<Plan, 'max_active_jobs' | 'max_professional_categories' | 'removes_ads' | 'includes_boost' | 'allows_urgency' | 'max_client_conversations'>

export const FREE_PLAN: PlanLimits = {
  max_active_jobs: 2,
  max_professional_categories: 1,
  removes_ads: false,
  includes_boost: false,
  allows_urgency: false,
  max_client_conversations: 5
}

const PREMIUM_PLAN: PlanLimits = {
  max_active_jobs: 9999,
  max_professional_categories: 10,
  removes_ads: true,
  includes_boost: true,
  allows_urgency: true,
  max_client_conversations: 9999
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<any>(null)
  const profile = ref<Profile | null>(null)
  const subscription = ref<SubscriptionWithPlan | null>(null)
  const currentPlan = ref<Plan | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const blockedMessage = ref<string | null>(null)

  const isAuthenticated = computed(() => !!user.value)
  const isClient = computed(() => profile.value?.role === 'client')
  const isProfessional = computed(() => profile.value?.role === 'professional')
  const dashboardRoute = computed(() =>
    profile.value?.role === 'professional' ? '/professional/feed' : '/client/jobs'
  )
  const isPremium = computed(() => profile.value?.is_premium === true)
  const planLimits = computed<PlanLimits>(() => {
    if (isPremium.value && currentPlan.value) {
      return {
        max_active_jobs: currentPlan.value.max_active_jobs,
        max_professional_categories: currentPlan.value.max_professional_categories,
        removes_ads: currentPlan.value.removes_ads,
        includes_boost: currentPlan.value.includes_boost,
        allows_urgency: currentPlan.value.allows_urgency,
        max_client_conversations: currentPlan.value.max_client_conversations
      }
    }
    if (isPremium.value) return { ...PREMIUM_PLAN }
    return { ...FREE_PLAN }
  })

  async function init() {
    const { data: { session } } = await supabase.auth.getSession()
    user.value = session?.user ?? null
    if (user.value) {
      await Promise.all([fetchProfile(), fetchPlan()])
      if (profile.value?.is_blocked) {
        await expelBlocked(profile.value.block_reason)
        initialized.value = true
        return
      }
      touchLastSeen()
    }

    supabase.auth.onAuthStateChange((_event: string, session: { user: unknown } | null) => {
      user.value = (session as any)?.user ?? null
      setTimeout(async () => {
        if (user.value) {
          await Promise.all([fetchProfile(), fetchPlan()])
          touchLastSeen()
        } else {
          profile.value = null
          subscription.value = null
          currentPlan.value = null
        }
      }, 0)
    })

    initialized.value = true
  }

  async function touchLastSeen() {
    if (!user.value?.id || profile.value?.is_blocked) return
    const last = profile.value?.last_seen_at ? new Date(profile.value.last_seen_at).getTime() : 0
    if (Date.now() - last < 60 * 60 * 1000) return
    const now = new Date().toISOString()
    if (profile.value) profile.value.last_seen_at = now
    const { error } = await supabase.from('profiles').update({ last_seen_at: now }).eq('id', user.value.id)
    if (error) console.error('No se pudo registrar la última conexión:', error)
  }

  async function fetchProfile() {
    if (!user.value) return
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.value.id)
      .maybeSingle()
    if (error) { console.error('No se pudo recargar el perfil:', error); return }
    profile.value = data as Profile
  }

  async function fetchPlan() {
    if (!user.value) return
    const { data, error } = await supabase
      .from('user_subscriptions')
      .select('*, plan:plans(*)')
      .eq('user_id', user.value.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error) { console.error('No se pudo recargar la suscripción:', error); return }
    subscription.value = (data as SubscriptionWithPlan | null) ?? null
    currentPlan.value = isSubscriptionValid(subscription.value) ? subscription.value!.plan : null
  }

  async function login(email: string, password: string) {
    loading.value = true
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error

      const userId = data.user?.id
      if (userId) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('is_blocked, block_reason')
          .eq('id', userId)
          .maybeSingle()

        if (prof?.is_blocked) {
          await supabase.auth.signOut()
          user.value = null
          profile.value = null
          subscription.value = null
          currentPlan.value = null
          throw new Error(
            prof.block_reason ||
            'Tu cuenta fue suspendida. Contactá al soporte para más información.'
          )
        }

        await supabase
          .from('profiles')
          .update({ last_seen_at: new Date().toISOString() })
          .eq('id', userId)
      }
    } finally {
      loading.value = false
    }
  }

  async function expelBlocked(reason?: string | null) {
    blockedMessage.value = reason || 'Tu cuenta fue suspendida. Contactá al soporte para más información.'
    await logout()
  }

  async function logout() {
    await supabase.auth.signOut()
    user.value = null
    profile.value = null
    subscription.value = null
    currentPlan.value = null
  }

  return {
    user, profile, subscription, currentPlan, initialized, loading, blockedMessage, expelBlocked,
    isAuthenticated, isClient, isProfessional, dashboardRoute,
    planLimits, isPremium,
    init, login, logout, fetchProfile, fetchPlan
  }
})
