import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'

export const useFavoritesStore = defineStore('favorites', () => {
  const ids = ref<Set<string>>(new Set())
  const loadedFor = ref<string | null>(null)
  let inflight: Promise<void> | null = null

  async function load(force = false) {
    const auth = useAuthStore()
    const uid = auth.user?.id
    if (!uid || !auth.isClient) {
      ids.value = new Set()
      loadedFor.value = null
      return
    }
    if (!force && loadedFor.value === uid) return
    if (inflight) return inflight

    inflight = (async () => {
      const { data, error } = await supabase
        .from('favorite_professionals')
        .select('professional_id')
        .eq('client_id', uid)
      if (error) {
        console.error('No se pudieron cargar los favoritos:', error)
        return
      }
      ids.value = new Set((data ?? []).map((r: { professional_id: string }) => r.professional_id))
      loadedFor.value = uid
    })().finally(() => { inflight = null })

    return inflight
  }

  function isFavorite(professionalId: string): boolean {
    return ids.value.has(professionalId)
  }

  async function toggle(professionalId: string): Promise<boolean> {
    const auth = useAuthStore()
    const uid = auth.user?.id
    if (!uid) throw new Error('No hay sesión activa')

    const wasFavorite = ids.value.has(professionalId)
    setFavorite(professionalId, !wasFavorite)

    const { error } = wasFavorite
      ? await supabase
          .from('favorite_professionals')
          .delete()
          .eq('client_id', uid)
          .eq('professional_id', professionalId)
      : await supabase
          .from('favorite_professionals')
          .upsert(
            { client_id: uid, professional_id: professionalId },
            { onConflict: 'client_id,professional_id', ignoreDuplicates: true }
          )

    if (error) {
      setFavorite(professionalId, wasFavorite)
      throw new Error('No pudimos actualizar tus favoritos. Probá de nuevo.')
    }
    return !wasFavorite
  }

  function setFavorite(professionalId: string, value: boolean) {
    const next = new Set(ids.value)
    if (value) next.add(professionalId)
    else next.delete(professionalId)
    ids.value = next
  }

  return { ids, load, isFavorite, toggle }
})
