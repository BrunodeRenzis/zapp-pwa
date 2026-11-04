import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useLiveRefresh } from '@/shared/composables/useLiveRefresh'

// Si el backoffice bloquea la cuenta mientras se usa la app, la saca en el momento
// (antes seguía adentro hasta recargar). Escucha los cambios del propio perfil en
// tiempo real y, por si se perdió el aviso, vuelve a mirar al volver a la app o al
// recuperar la conexión. Va en ClientLayout y ProfessionalLayout.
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
    // La pantalla de ingreso muestra el motivo (auth.blockedMessage)
    router.replace({ name: 'login' })
  }

  useLiveRefresh(
    () => (auth.user?.id ? [{ table: 'profiles', filter: `id=eq.${auth.user.id}` }] : []),
    check
  )
}
