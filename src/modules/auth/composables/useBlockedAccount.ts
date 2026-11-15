import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'

export function useBlockedAccount() {
  const auth = useAuthStore()
  const router = useRouter()

  async function check() {
    const id = auth.user?.id
    if (!id) return
    const { data, error } = await supabase
      .from('profiles')
      .select('is_blocked, block_reason')
      .eq('id', id)
      .maybeSingle()
    if (error || !data?.is_blocked) return
    await auth.expelBlocked(data.block_reason)
    router.replace({ name: 'login' })
  }

  useLiveRefresh(
    () => (auth.user?.id ? [{ table: 'profiles', filter: `id=eq.${auth.user.id}` }] : []),
    check
  )
}
