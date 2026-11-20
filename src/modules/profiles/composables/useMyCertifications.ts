import { onMounted, ref } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { Certifications } from '@/types/database'

export type CertReviewFields = Pick<Certifications, 'is_checked' | 'is_active' | 'is_expired' | 'expiration_date'>

export function useMyCertifications() {
  const auth = useAuthStore()
  const certs = ref<CertReviewFields[]>([])
  const loaded = ref(false)

  onMounted(async () => {
    if (auth.user?.id) {
      const { data } = await supabase
        .from('certifications')
        .select('is_checked, is_active, is_expired, expiration_date')
        .eq('professional_id', auth.user.id)
      certs.value = (data ?? []) as CertReviewFields[]
    }
    loaded.value = true
  })

  return { certs, loaded }
}
