import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { useRouter } from 'vue-router'
import type { RegisterBaseForm, RegisterLocationForm, RegisterProfessionalForm } from '@/modules/auth/types'

export function useAuth() {
  const auth = useAuthStore()
  const toast = useToast()
  const router = useRouter()

  async function login(email: string, password: string) {
    try {
      await auth.login(email, password)
      router.push(auth.dashboardRoute)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al iniciar sesión'
      toast.error(msg)
    }
  }

  async function registerClient(base: RegisterBaseForm, location: RegisterLocationForm) {
    const email = base.email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signUp({
      email,
      password: base.password
    })
    if (error) throw new Error(error.message)
    if (!data.user) throw new Error('Error al crear el usuario')

    const { error: profileError } = await supabase.from('profiles').insert({
      id: data.user.id,
      role: 'client',
      full_name: base.full_name,
      email,
      phone: base.phone || null,
      dni: base.dni,
      city: location.city || null,
      province: location.province || null,
      address: location.address || null,
      latitude: location.latitude,
      longitude: location.longitude,
      is_active: true
    })
    if (profileError) throw new Error(profileError.message)

    // Dejar la sesión y el perfil listos para entrar directo a la app
    auth.user = data.user
    await Promise.all([auth.fetchProfile(), auth.fetchPlan()])
  }

  async function registerProfessional(
    base: RegisterBaseForm,
    location: RegisterLocationForm,
    professional: RegisterProfessionalForm
  ) {
    const email = base.email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signUp({
      email,
      password: base.password
    })
    if (error) throw new Error(error.message)
    if (!data.user) throw new Error('Error al crear el usuario')

    // Subir certificado de matrícula (opcional, best-effort)
    let licenseUrl: string | null = null
    if (professional.license_file) {
      const ext = professional.license_file.name.split('.').pop() ?? 'jpg'
      const path = `${data.user.id}/certificate.${ext}`
      const { error: upErr } = await supabase.storage
        .from('licenses')
        .upload(path, professional.license_file, { upsert: true })
      if (!upErr) {
        licenseUrl = supabase.storage.from('licenses').getPublicUrl(path).data.publicUrl
      } else {
        console.error('License upload error:', upErr)
      }
    }

    const { error: profileError } = await supabase.from('profiles').insert({
      id: data.user.id,
      role: 'professional',
      full_name: base.full_name,
      email,
      phone: base.phone || null,
      dni: base.dni,
      city: location.city || null,
      province: location.province || null,
      address: location.address || null,
      latitude: location.latitude,
      longitude: location.longitude,
      professional_title: professional.professional_title,
      description: professional.description || null,
      license_url: licenseUrl,
      is_active: true
    })
    if (profileError) throw new Error(profileError.message)

    // Link categories
    if (professional.category_ids.length > 0) {
      const services = professional.category_ids.map(cat_id => ({
        professional_id: data.user!.id,
        category_id: cat_id
      }))
      await supabase.from('professional_services').insert(services)
    }

    // Dejar la sesión y el perfil listos para entrar directo a la app
    auth.user = data.user
    await Promise.all([auth.fetchProfile(), auth.fetchPlan()])
  }

  async function logout() {
    await auth.logout()
    router.push('/auth/login')
  }

  async function requestPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/#/auth/reset-password`
    })
    if (error) throw new Error(error.message)
  }

  return { login, registerClient, registerProfessional, logout, requestPasswordReset }
}
