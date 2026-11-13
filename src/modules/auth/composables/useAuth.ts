import { supabase } from '@/lib/supabase'
import { appOrigin } from '@/lib/platform'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useToast } from '@/shared/composables/useToast'
import { useRouter, useRoute } from 'vue-router'
import { safeRedirect } from '@/shared/utils/navigation'
import type { RegisterBaseForm, RegisterLocationForm, RegisterProfessionalForm } from '@/modules/auth/types'

// Convierte string vacío/whitespace a null, para no mandar '' a columnas opcionales
function toNull(value: string | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function useAuth() {
  const auth = useAuthStore()
  const toast = useToast()
  const router = useRouter()
  const route = useRoute()

  async function login(email: string, password: string) {
    try {
      await auth.login(email, password)
      // Si la mandaron a ingresar desde otra pantalla (o desde la landing), vuelve ahí
      router.push(safeRedirect(route.query.redirect) ?? auth.dashboardRoute)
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
        console.error('No se pudo subir la foto de la matrícula (la cuenta se crea igual):', upErr)
      }
    }

    // Perfil base (sin datos de certificación, que ahora viven aparte)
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
      description: toNull(professional.description),
      is_active: true
    })
    if (profileError) throw new Error(profileError.message)

    // Link con los rubros (tabla puente existente)
    if (professional.category_ids.length > 0) {
      const services = professional.category_ids.map(cat_id => ({
        professional_id: data.user!.id,
        category_id: cat_id
      }))
      await supabase.from('professional_services').insert(services)
    }

    // Certificación: una fila por cada rubro elegido, con los mismos datos de acreditación.
    // Si no eligió ningún rubro, se guarda una única fila sin category_id.
    const baseCertification = {
      professional_id: data.user.id,
      category_id: professional.category_ids.length > 0 ? // Si hay alguna categoria seleccionada, se agrega. Sino es null.
      professional.category_ids.map(cat_id => ({
        category_id: cat_id
      })) : null,
      accreditation_type: toNull(professional.accreditation_type),
      accreditation_type_other: professional.accreditation_type === 'Otro'
        ? toNull(professional.accreditation_type_other)
        : null,
      issuing_institution: toNull(professional.issuing_institution),
      issuing_institution_other: professional.issuing_institution === 'Otro'
        ? toNull(professional.issuing_institution_other)
        : null,
      professional_title: professional.professional_title, // ! El professional_title se repite en doos tablas, en profiles y en certifications. Lo mejor seria tener el RegisterProfessionalForm para datos relacionados al usuario y tener otra interfaz para lo que es la tabla de certifications pero por ahora esta bien. CORREGIR EN EL FUTURO.
      registration_number: toNull(professional.registration_number),
      professional_category_number: toNull(professional.professional_category_number),
      issuing_date: toNull(professional.issuing_date),
      expiration_date: toNull(professional.expiration_date),
      verification_link: toNull(professional.verification_link),
      license_url: licenseUrl, 
      is_active: true
    }

    // Unificamos antes del map: así category_id queda tipado como string | null
    // de forma consistente en TODAS las filas, sin ramas de tipos distintos.
    const categoryIdsForCert: (string | null)[] = professional.category_ids.length > 0
      ? professional.category_ids
      : [null]

    const certifications = categoryIdsForCert.map(cat_id => ({
      ...baseCertification,
      category_id: cat_id
    }))

    const { error: certError } = await supabase
      .from('certifications')
      .insert(certifications)
    if (certError) throw new Error(certError.message)

    auth.user = data.user
    await Promise.all([auth.fetchProfile(), auth.fetchPlan()])
  }

  async function logout() {
    await auth.logout()
    router.push('/auth/login')
  }

  async function requestPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      // En la app nativa sin VITE_APP_URL no se manda: Supabase usa su "Site URL"
      ...(appOrigin() ? { redirectTo: `${appOrigin()}/auth/reset-password` } : {})
    })
    if (error) throw new Error(error.message)
  }

  return { login, registerClient, registerProfessional, logout, requestPasswordReset }
}