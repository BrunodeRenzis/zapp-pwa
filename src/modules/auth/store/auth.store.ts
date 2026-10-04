import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Profile, Plan } from '@/types/database'

type PlanLimits = Pick<Plan, 'max_active_jobs' | 'max_professional_categories' | 'removes_ads' | 'includes_boost' | 'allows_urgency' | 'max_client_conversations'>

const FREE_PLAN: PlanLimits = {
  max_active_jobs: 2,
  max_professional_categories: 1,
  removes_ads: false,
  includes_boost: false,
  allows_urgency: false,
  max_client_conversations: 5
}

// Límites Premium usados cuando el usuario es premium por flag (is_premium) sin
// una suscripción en user_subscriptions (confirmación simple de la fase 1).
const PREMIUM_PLAN: PlanLimits = {
  max_active_jobs: 9999,
  max_professional_categories: 10,
  removes_ads: true,
  includes_boost: true,
  allows_urgency: true,
  max_client_conversations: 9999
}

export const useAuthStore = defineStore('auth', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const user = ref<any>(null)
  const profile = ref<Profile | null>(null)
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
  const planLimits = computed<PlanLimits>(() => {
    // 1) Si hay una suscripción real (user_subscriptions), manda esa.
    if (currentPlan.value) {
      return {
        max_active_jobs: currentPlan.value.max_active_jobs,
        max_professional_categories: currentPlan.value.max_professional_categories,
        removes_ads: currentPlan.value.removes_ads,
        includes_boost: currentPlan.value.includes_boost,
        allows_urgency: currentPlan.value.allows_urgency,
        max_client_conversations: currentPlan.value.max_client_conversations
      }
    }
    // 2) Fase 1: premium por flag → límites premium.
    if (profile.value?.is_premium) return { ...PREMIUM_PLAN }
    // 3) Gratis.
    return { ...FREE_PLAN }
  })
  const isPremium = computed(() =>
    profile.value?.is_premium === true ||
    (!!currentPlan.value && currentPlan.value.price > 0)
  )

  async function init() {
    const { data: { session } } = await supabase.auth.getSession()
    user.value = session?.user ?? null
    if (user.value) {
      await Promise.all([fetchProfile(), fetchPlan()])
      // Si el usuario fue bloqueado mientras tenía sesión activa, expulsarlo
      if (profile.value?.is_blocked) {
        blockedMessage.value = profile.value.block_reason ||
          'Tu cuenta fue suspendida. Contactá al soporte para más información.'
        await logout()
        initialized.value = true
        return
      }
    }

    supabase.auth.onAuthStateChange((_event: string, session: { user: unknown } | null) => {
      user.value = (session as any)?.user ?? null
      setTimeout(async () => {
        if (user.value) {
          await Promise.all([fetchProfile(), fetchPlan()])
        } else {
          profile.value = null
          currentPlan.value = null
        }
      }, 0)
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
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error

      // Verificar si el usuario está bloqueado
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
          currentPlan.value = null
          throw new Error(
            prof.block_reason ||
            'Tu cuenta fue suspendida. Contactá al soporte para más información.'
          )
        }

        // Registrar última conexión
        await supabase
          .from('profiles')
          .update({ last_seen_at: new Date().toISOString() })
          .eq('id', userId)
      }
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
    user, profile, currentPlan, initialized, loading, blockedMessage,
    isAuthenticated, isClient, isProfessional, dashboardRoute,
    planLimits, isPremium,
    init, login, logout, fetchProfile, fetchPlan
  }
})
