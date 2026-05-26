import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/database'

export const useAuthStore = defineStore('auth', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const user = ref<any>(null)
  const profile = ref<Profile | null>(null)
  const initialized = ref(false)
  const loading = ref(false)

  const isAuthenticated = computed(() => !!user.value)
  const isClient = computed(() => profile.value?.role === 'client')
  const isProfessional = computed(() => profile.value?.role === 'professional')
  const dashboardRoute = computed(() =>
    profile.value?.role === 'professional' ? '/professional/feed' : '/client/jobs'
  )

  async function init() {
    const { data: { session } } = await supabase.auth.getSession()
    user.value = session?.user ?? null
    if (user.value) await fetchProfile()

    supabase.auth.onAuthStateChange(async (_event: string, session: { user: unknown } | null) => {
      user.value = (session as any)?.user ?? null
      if (user.value) {
        await fetchProfile()
      } else {
        profile.value = null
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
  }

  return {
    user,
    profile,
    initialized,
    loading,
    isAuthenticated,
    isClient,
    isProfessional,
    dashboardRoute,
    init,
    login,
    logout,
    fetchProfile
  }
})
