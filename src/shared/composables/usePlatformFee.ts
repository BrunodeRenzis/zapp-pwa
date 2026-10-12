import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'

// Comisión de la plataforma (platform_settings). Los profesionales Premium pagan
// premium_fee_percent; el resto, platform_fee_percent. Lo que se cobra de verdad
// lo calcula create-job-preference con la misma fórmula.
interface FeeRates {
  base: number
  premium: number
}

let cachedRates: FeeRates | null = null

export function usePlatformFee() {
  const auth = useAuthStore()
  const rates = ref<FeeRates>(cachedRates ?? { base: 10, premium: 5 })
  const loading = ref(false)

  // % que paga el usuario logueado
  const feePercent = computed(() => auth.isPremium ? rates.value.premium : rates.value.base)

  async function loadFee() {
    if (cachedRates !== null) { rates.value = cachedRates; return }
    loading.value = true
    const { data } = await supabase
      .from('platform_settings')
      .select('platform_fee_percent, premium_fee_percent')
      .single()
    if (data) {
      const base = Number(data.platform_fee_percent)
      cachedRates = { base, premium: Number(data.premium_fee_percent ?? base) }
      rates.value = cachedRates
    }
    loading.value = false
  }

  function breakdown(amount: number) {
    const fee = Math.round(amount * feePercent.value) / 100
    return { fee, net: amount - fee, percent: feePercent.value }
  }

  return { feePercent, rates, loading, loadFee, breakdown }
}
