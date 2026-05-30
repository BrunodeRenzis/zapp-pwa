import { ref } from 'vue'
import { supabase } from '@/lib/supabase'

let cachedFee: number | null = null

export function usePlatformFee() {
  const feePercent = ref(cachedFee ?? 10)
  const loading = ref(false)

  async function loadFee() {
    if (cachedFee !== null) { feePercent.value = cachedFee; return }
    loading.value = true
    const { data } = await supabase
      .from('platform_settings')
      .select('platform_fee_percent')
      .single()
    if (data) {
      cachedFee = Number(data.platform_fee_percent)
      feePercent.value = cachedFee
    }
    loading.value = false
  }

  function breakdown(amount: number) {
    const fee = Math.round(amount * feePercent.value) / 100
    return { fee, net: amount - fee, percent: feePercent.value }
  }

  return { feePercent, loading, loadFee, breakdown }
}
