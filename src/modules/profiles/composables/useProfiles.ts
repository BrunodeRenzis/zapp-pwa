import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import type { Profile } from '@/types/database'

export function useProfiles() {
  const auth = useAuthStore()
  const toast = useToast()

  async function updateProfile(data: Partial<Profile>) {
    if (!auth.user?.id) return
    const { error } = await supabase
      .from('profiles')
      .update(data)
      .eq('id', auth.user.id)
    if (error) throw new Error(error.message)
    await auth.fetchProfile()
    toast.success('Perfil actualizado')
  }

  async function uploadAvatar(file: File): Promise<string | null> {
    if (!auth.user?.id) return null
    const ext = file.name.split('.').pop()
    const path = `${auth.user.id}/avatar.${ext}`
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    if (error) { toast.error('Error al subir imagen'); return null }
    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    return data.publicUrl
  }

  return { updateProfile, uploadAvatar }
}
