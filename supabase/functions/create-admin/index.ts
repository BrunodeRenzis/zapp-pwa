// @ts-nocheck
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const supabaseAuth = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const token = authHeader.replace(/^Bearer\s+/i, '')
    const { data: { user }, error: userErr } = await supabaseAuth.auth.getUser(token)
    if (userErr || !user) return json({ error: 'No autenticado' }, 401)

    const admin = createClient(supabaseUrl, serviceKey)

    const rolesDe = async (uid: string) => {
      const { data } = await admin
        .from('user_roles')
        .select('id, expires_at, role:roles(name)')
        .eq('user_id', uid)
      return (data ?? []).map((r) => ({
        id: r.id,
        name: Array.isArray(r.role) ? r.role[0]?.name : r.role?.name,
        vigente: !r.expires_at || new Date(r.expires_at).getTime() > Date.now(),
      }))
    }

    const propios = await rolesDe(user.id)
    if (!propios.some((r) => r.name === 'super_admin' && r.vigente)) {
      return json({ error: 'Solo un super admin puede dar acceso al backoffice' }, 403)
    }

    const body = await req.json().catch(() => ({}))
    const email = String(body.email ?? '').trim().toLowerCase()
    if (!EMAIL.test(email)) return json({ error: 'El email no es válido' }, 400)
    const redirectTo = typeof body.redirect_to === 'string' ? body.redirect_to : undefined

    let userId = await buscarUsuario(admin, email)
    let invitado = false

    if (userId) {
      const { data: cuenta } = await admin.auth.admin.getUserById(userId)
      const pendiente = !cuenta?.user?.last_sign_in_at
      const actuales = await rolesDe(userId)
      const yaEsAdmin = actuales.some((r) => (r.name === 'admin' || r.name === 'super_admin') && r.vigente)
      if (yaEsAdmin && !pendiente) return json({ error: 'Ese usuario ya es administrador' }, 409)

      if (pendiente) {
        const error = await reenviarInvitacion(admin, email, redirectTo)
        if (error) {
          console.error('[create-admin] No se pudo reenviar:', error)
          return json({ error: mensajeInvitacion(error) }, 400)
        }
        invitado = true
      }
      if (yaEsAdmin) return json({ user_id: userId, invited: true, resent: true })
    } else {
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo })
      if (error || !data?.user) {
        console.error('[create-admin] No se pudo invitar:', error?.message)
        return json({ error: mensajeInvitacion(error?.message) }, 400)
      }
      userId = data.user.id
      invitado = true
    }

    const { data: rol } = await admin.from('roles').select('id').eq('name', 'admin').single()
    if (!rol) return json({ error: 'No existe el rol admin' }, 500)

    const { error: rolErr } = await admin.from('user_roles').upsert(
      {
        user_id: userId,
        role_id: rol.id,
        granted_by: user.id,
        granted_at: new Date().toISOString(),
        expires_at: null,
      },
      { onConflict: 'user_id,role_id' },
    )
    if (rolErr) {
      console.error('[create-admin] No se pudo dar el rol:', rolErr.message)
      return json({ error: 'No se pudo dar el rol de admin' }, 500)
    }

    await admin.from('admin_audit_log').insert({
      admin_id: user.id,
      action: 'create_admin',
      target_user_id: userId,
      details: { granted_role: 'admin', invited: invitado },
    })

    return json({ user_id: userId, invited: invitado })
  } catch (err) {
    console.error('[create-admin] Error inesperado:', err)
    return json({ error: 'Error inesperado al crear el admin' }, 500)
  }
})

async function buscarUsuario(admin, email: string): Promise<string | null> {
  const patron = email.replace(/[\\%_]/g, (c) => `\\${c}`)
  const { data: perfiles } = await admin.from('profiles').select('id, email').ilike('email', patron).limit(5)
  const perfil = (perfiles ?? []).find((p) => String(p.email ?? '').toLowerCase() === email)
  if (perfil) return perfil.id

  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    const encontrado = data.users.find((u) => (u.email ?? '').toLowerCase() === email)
    if (encontrado) return encontrado.id
    if (data.users.length < 1000) break
  }
  return null
}

async function reenviarInvitacion(admin, email: string, redirectTo?: string): Promise<string | null> {
  const invitacion = await admin.auth.admin.inviteUserByEmail(email, { redirectTo })
  if (!invitacion.error) return null
  if (!/already|registered|exists/i.test(invitacion.error.message)) return invitacion.error.message
  const recuperacion = await admin.auth.resetPasswordForEmail(email, { redirectTo })
  return recuperacion.error ? recuperacion.error.message : null
}

function mensajeInvitacion(mensaje?: string): string {
  if (mensaje && /rate limit/i.test(mensaje)) {
    return 'Se mandaron muchos mails en poco tiempo. Probá de nuevo en un rato.'
  }
  return 'No se pudo mandar la invitación'
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
