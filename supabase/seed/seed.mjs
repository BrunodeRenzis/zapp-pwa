import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline/promises'
import { randomUUID, createHash } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { LUGARES, PROFESIONALES, CLIENTES, TRABAJOS, REFERIDOS, CODIGOS, RETIROS, AVISOS, FAVORITOS } from './datos.mjs'

const DIR = path.dirname(fileURLToPath(import.meta.url))
const RAIZ = path.resolve(DIR, '../..')
const IMG = path.join(DIR, 'imagenes')
const ARGS = new Set(process.argv.slice(2))
const MODO = ARGS.has('--validar') ? 'validar' : ARGS.has('--prueba') ? 'prueba' : 'cargar'

const RUBROS = ['Electricista', 'Plomero', 'Pintor', 'Carpintero', 'Albañil', 'Gasista', 'Jardinero', 'Techista', 'Herrero', 'Cerrajero', 'Fumigador', 'Técnico de aire acondicionado']
const BUCKETS = ['avatars', 'job-photos', 'licenses', 'reports', 'portfolio']
const RESPUESTA = 'Respuesta a la denuncia del cliente'
const LIMITE_GRATIS = 2
let tocoLaBase = false

const AHORA = Date.now()
const HORA = 3600000
const DIA = 24 * HORA
const hace = dias => new Date(AHORA - dias * DIA)
const iso = fecha => fecha.toISOString()
function enArgentina(diasDesdeHoy, hora) {
  const hoy = new Date(AHORA - 3 * HORA)
  return new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() + diasDesdeHoy, hora + 3))
}
const dia = diasDesdeHoy => iso(enArgentina(diasDesdeHoy, 12)).slice(0, 10)
const numero = (texto, mod) => parseInt(createHash('md5').update(texto).digest('hex').slice(0, 8), 16) % mod

function leerEnv(archivo) {
  if (!fs.existsSync(archivo)) return {}
  const env = {}
  for (const linea of fs.readFileSync(archivo, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
  return env
}

const PERSONAS = new Map()
for (const p of PROFESIONALES) PERSONAS.set(p.clave, { ...p, rol: 'professional' })
for (const c of CLIENTES) PERSONAS.set(c.clave, { ...c, rol: 'client' })
const persona = clave => PERSONAS.get(clave)

function premiumEn(clave, diasAtras) {
  const pr = persona(clave)?.premium
  return !!pr && diasAtras <= pr.desde && diasAtras >= -pr.hasta
}
function estadoDe(t) {
  if (t.cancelado) return 'cancelled'
  if (t.confirmado) return 'completed'
  if (t.elegido && t.pago) return 'in_progress'
  if (t.presupuestos?.length) return 'quoted'
  return 'open'
}
const verificado = clave => persona(clave)?.verificado !== null
const archivoFoto = nombre => path.join(IMG, 'trabajos', `${nombre}.jpg`)
const archivoPerfil = clave => path.join(IMG, 'perfiles', `${clave}.jpg`)
const archivoAcreditacion = (clave, i) => path.join(IMG, 'acreditaciones', `${clave}-${i + 1}.jpg`)

function validar() {
  const errores = []
  const mal = texto => errores.push(texto)
  const dnis = new Set()
  for (const [clave, x] of PERSONAS) {
    if (!LUGARES[x.lugar]) mal(`${clave}: lugar desconocido ${x.lugar}`)
    if (dnis.has(x.dni)) mal(`${clave}: DNI repetido`)
    dnis.add(x.dni)
    if (!/^[1-9]\d{6,7}$/.test(x.dni)) mal(`${clave}: DNI inválido`)
    if ((x.rol === 'professional' || x.foto) && !fs.existsSync(archivoPerfil(clave))) mal(`${clave}: falta la foto de perfil`)
  }
  for (const p of PROFESIONALES) {
    for (const r of p.rubros) if (!RUBROS.includes(r)) mal(`${p.clave}: rubro desconocido ${r}`)
    if (p.rubros.length > 1 && !p.premium) mal(`${p.clave}: más de un rubro sin haber tenido Premium`)
    p.acreditaciones.forEach((a, i) => {
      if (!p.rubros.includes(a.rubro)) mal(`${p.clave}: acreditación de un rubro que no ofrece`)
      if (a.subida > p.alta) mal(`${p.clave}: acreditación subida antes del alta`)
      if (!fs.existsSync(archivoAcreditacion(p.clave, i))) mal(`${p.clave}: falta la imagen de la acreditación ${i + 1}`)
    })
    const vigente = p.acreditaciones.some(a => a.estado === 'aprobada' && (a.vencimiento == null || a.vencimiento > 0))
    if (verificado(p.clave) && !vigente) mal(`${p.clave}: verificado sin acreditación aprobada vigente`)
  }
  const claves = new Set()
  const activos = new Map()
  for (const t of TRABAJOS) {
    const c = persona(t.cliente)
    if (claves.has(t.clave)) mal(`${t.clave}: clave repetida`)
    claves.add(t.clave)
    if (!c || c.rol !== 'client') { mal(`${t.clave}: cliente desconocido`); continue }
    if (!RUBROS.includes(t.rubro)) mal(`${t.clave}: rubro desconocido`)
    if (t.publicado > c.alta) mal(`${t.clave}: publicado antes del alta del cliente`)
    if (t.urgencia === 'urgente' && !premiumEn(t.cliente, t.publicado)) mal(`${t.clave}: "urgente" es solo para clientes con Premium`)
    for (const f of [...(t.fotos ?? []), ...(t.terminado?.fotos ?? []), ...(t.denuncia?.evidencia ? [t.denuncia.evidencia] : [])]) if (!fs.existsSync(archivoFoto(f))) mal(`${t.clave}: falta la foto ${f}`)
    if (t.directo && !persona(t.directo)?.rubros?.includes(t.rubro)) mal(`${t.clave}: pedido directo a quien no ofrece el rubro`)
    const pros = new Set()
    for (const q of t.presupuestos ?? []) {
      const pr = persona(q.pro)
      if (!pr || pr.rol !== 'professional') { mal(`${t.clave}: presupuesto de ${q.pro} desconocido`); continue }
      if (!pr.rubros.includes(t.rubro)) mal(`${t.clave}: ${q.pro} no ofrece ${t.rubro}`)
      if (!verificado(q.pro)) mal(`${t.clave}: ${q.pro} presupuesta sin estar verificado`)
      if (pros.has(q.pro)) mal(`${t.clave}: dos presupuestos de ${q.pro}`)
      pros.add(q.pro)
      if (q.enviado > t.publicado) mal(`${t.clave}: presupuesto anterior a la publicación`)
      if (q.enviado > pr.alta) mal(`${t.clave}: presupuesto anterior al alta de ${q.pro}`)
      if (t.pago && q.enviado < t.pago.hace) mal(`${t.clave}: presupuesto posterior al pago`)
      if (t.directo && q.pro !== t.directo) mal(`${t.clave}: presupuesto de otro en un pedido directo`)
    }
    if (t.elegido && !pros.has(t.elegido)) mal(`${t.clave}: el elegido no presupuestó`)
    if (t.pago && !t.elegido) mal(`${t.clave}: pago sin elegido`)
    if (t.terminado && !t.pago) mal(`${t.clave}: terminado sin pago`)
    if (t.terminado && t.terminado.hace > t.pago.hace) mal(`${t.clave}: terminado antes del pago`)
    if (t.confirmado && !t.terminado) mal(`${t.clave}: confirmado sin terminar`)
    if (t.confirmado && t.confirmado.hace > t.terminado.hace) mal(`${t.clave}: confirmado antes de terminar`)
    if (t.cancelado && (t.terminado || t.confirmado)) mal(`${t.clave}: cancelado y terminado`)
    if (t.cancelado && t.pago && t.cancelado.hace > t.pago.hace) mal(`${t.clave}: cancelado antes del pago`)
    if (t.resenas?.cliente && !t.confirmado) mal(`${t.clave}: reseña del cliente sin confirmar`)
    if (t.resenas?.profesional && !t.terminado) mal(`${t.clave}: reseña del profesional sin terminar`)
    if (t.denuncia && !t.terminado) mal(`${t.clave}: denuncia sin trabajo terminado`)
    if (t.chat && !t.pago) mal(`${t.clave}: chat sin pago`)
    if (t.pago) for (const [, , horas] of t.chat ?? []) if (horas >= t.pago.hace * 24) mal(`${t.clave}: mensaje en el futuro`)
    const estado = estadoDe(t)
    if (['open', 'quoted', 'in_progress'].includes(estado)) activos.set(t.cliente, (activos.get(t.cliente) ?? 0) + 1)
    if (estado === 'in_progress' && !t.terminado && !premiumEn(t.elegido, 0)) activos.set(t.elegido, (activos.get(t.elegido) ?? 0) + 1)
  }
  for (const [clave, n] of activos) if (n > LIMITE_GRATIS && !premiumEn(clave, 0)) mal(`${clave}: ${n} trabajos activos con el plan gratis`)
  for (const r of REFERIDOS) {
    if (!persona(r.invita) || !persona(r.invitado)) mal(`referido ${r.invita} → ${r.invitado}: persona desconocida`)
    if (r.trabajo) {
      const t = TRABAJOS.find(x => x.clave === r.trabajo)
      if (!t?.confirmado || t.cliente !== r.invitado) mal(`referido ${r.invitado}: el trabajo no es un trabajo confirmado del invitado`)
    }
  }
  for (const r of RETIROS) if (!persona(r.pro)?.retiro) mal(`retiro de ${r.pro}: no tiene alias`)
  for (const a of AVISOS) if (!persona(a.para)) mal(`aviso para ${a.para}: persona desconocida`)
  for (const [cliente, pros] of Object.entries(FAVORITOS)) {
    if (persona(cliente)?.rol !== 'client') mal(`favoritos de ${cliente}: no es un cliente`)
    for (const pro of pros) if (persona(pro)?.rol !== 'professional' || !verificado(pro)) mal(`favoritos de ${cliente}: ${pro} no es un profesional verificado`)
    if (new Set(pros).size !== pros.length) mal(`favoritos de ${cliente}: repetidos`)
  }
  return errores
}

async function conectar() {
  const env = { ...leerEnv(path.join(RAIZ, '.env')), ...leerEnv(path.join(DIR, '.env.seed.local')), ...process.env }
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL
  const clave = env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !clave) throw new Error('Faltan SUPABASE_SERVICE_ROLE_KEY (en supabase/seed/.env.seed.local) o la URL del proyecto.')
  if (MODO === 'cargar' && (env.SEED_PASSWORD ?? '').length < 8) throw new Error('Falta SEED_PASSWORD (8 caracteres o más) en supabase/seed/.env.seed.local.')
  const { createClient } = await import('@supabase/supabase-js')
  const supa = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } })
  return { supa, url, password: env.SEED_PASSWORD, dominio: env.SEED_EMAIL_DOMAIN || 'zapp.test' }
}

async function ok(promesa, paso) {
  const r = await promesa
  if (r.error) throw new Error(`${paso}: ${r.error.message}`)
  return r
}

async function todosLosUsuarios(supa) {
  const usuarios = []
  for (let page = 1; ; page++) {
    const { data, error } = await supa.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw new Error(`listar usuarios: ${error.message}`)
    usuarios.push(...data.users)
    if (data.users.length < 1000) return usuarios
  }
}

async function archivosDe(supa, bucket, carpeta = '') {
  const archivos = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supa.storage.from(bucket).list(carpeta, { limit: 1000, offset })
    if (error) throw new Error(`listar ${bucket}/${carpeta}: ${error.message}`)
    for (const item of data) {
      const ruta = carpeta ? `${carpeta}/${item.name}` : item.name
      if (item.id === null) archivos.push(...await archivosDe(supa, bucket, ruta))
      else archivos.push(ruta)
    }
    if (data.length < 1000) return archivos
  }
}

const TABLAS = ['messages', 'conversations', 'reviews', 'reports', 'notification_queue', 'admin_audit_log', 'push_tokens', 'favorite_professionals',
  'portfolio_items', 'job_payments', 'withdrawal_requests', 'user_benefits', 'referrals', 'referral_codes', 'subscription_payments', 'user_subscriptions',
  'job_quotes', 'jobs', 'certifications', 'professional_services']
const COLUMNA_CLAVE = { favorite_professionals: 'client_id', referral_codes: 'user_id', subscription_payments: 'mp_payment_id' }

async function leerBase(supa) {
  const [roles, userRoles, rubros, planes, ajustes] = await Promise.all([
    ok(supa.from('roles').select('id, name'), 'leer roles'),
    ok(supa.from('user_roles').select('user_id, role_id, expires_at'), 'leer user_roles'),
    ok(supa.from('service_categories').select('id, name'), 'leer rubros'),
    ok(supa.from('plans').select('id, name, price, is_active'), 'leer planes'),
    ok(supa.from('platform_settings').select('platform_fee_percent, premium_fee_percent').limit(1), 'leer comisión')
  ])
  const nombreRol = Object.fromEntries(roles.data.map(r => [r.id, r.name]))
  const admins = [...new Set(userRoles.data.map(r => r.user_id))]
  const superAdmin = userRoles.data.find(r => nombreRol[r.role_id] === 'super_admin')?.user_id ?? admins[0]
  const rubro = Object.fromEntries(rubros.data.map(r => [r.name, r.id]))
  const faltan = RUBROS.filter(r => !rubro[r])
  if (faltan.length) throw new Error(`Faltan rubros en la base: ${faltan.join(', ')}`)
  const pagos = planes.data.filter(p => p.is_active && Number(p.price) > 0)
  const planCliente = pagos.find(p => /cliente/i.test(p.name))
  const planPro = pagos.find(p => !/cliente/i.test(p.name))
  if (!planCliente || !planPro) throw new Error('No encontré los planes Premium y Premium Cliente.')
  const comision = { base: Number(ajustes.data[0]?.platform_fee_percent ?? 10), premium: Number(ajustes.data[0]?.premium_fee_percent ?? 5) }
  return { admins, superAdmin, rubro, planCliente, planPro, comision }
}

async function resumenBorrado(supa, base) {
  const conteos = {}
  for (const t of [...TABLAS, 'profiles']) {
    let consulta = supa.from(t).select('*', { count: 'exact', head: true })
    if (t === 'profiles' && base.admins.length) consulta = consulta.not('id', 'in', `(${base.admins.join(',')})`)
    conteos[t] = (await ok(consulta, `contar ${t}`)).count
  }
  const usuarios = await todosLosUsuarios(supa)
  const archivos = {}
  for (const b of BUCKETS) archivos[b] = (await archivosDe(supa, b)).filter(r => !base.admins.some(a => r.startsWith(`${a}/`))).length
  return { conteos, usuarios, archivos }
}

async function borrar(supa, base) {
  const fuera = `(${base.admins.join(',')})`
  console.log('Borrando datos…')
  await ok(supa.from('jobs').update({ accepted_quote_id: null }).not('accepted_quote_id', 'is', null), 'soltar presupuestos aceptados')
  for (const t of TABLAS) await ok(supa.from(t).delete().not(COLUMNA_CLAVE[t] ?? 'id', 'is', null), `borrar ${t}`)
  if (base.admins.length) {
    await ok(supa.from('platform_settings').update({ updated_by: null }).not('updated_by', 'is', null).not('updated_by', 'in', fuera), 'soltar autor de la comisión')
    await ok(supa.from('user_roles').update({ granted_by: null }).not('granted_by', 'is', null).not('granted_by', 'in', fuera), 'soltar autor de los roles')
    await ok(supa.from('profiles').delete().not('id', 'in', fuera), 'borrar perfiles')
  } else {
    await ok(supa.from('platform_settings').update({ updated_by: null }).not('updated_by', 'is', null), 'soltar autor de la comisión')
    await ok(supa.from('profiles').delete().not('id', 'is', null), 'borrar perfiles')
  }
  console.log('Vaciando buckets…')
  for (const b of BUCKETS) {
    const rutas = (await archivosDe(supa, b)).filter(r => !base.admins.some(a => r.startsWith(`${a}/`)))
    for (let i = 0; i < rutas.length; i += 100) await ok(supa.storage.from(b).remove(rutas.slice(i, i + 100)), `vaciar ${b}`)
  }
  console.log('Borrando cuentas…')
  for (const u of await todosLosUsuarios(supa)) {
    if (base.admins.includes(u.id)) continue
    const { error } = await supa.auth.admin.deleteUser(u.id)
    if (error) throw new Error(`borrar la cuenta ${u.email}: ${error.message}`)
  }
}

async function insertar(supa, tabla, filas) {
  for (let i = 0; i < filas.length; i += 200) await ok(supa.from(tabla).insert(filas.slice(i, i + 200)), `cargar ${tabla}`)
}

async function cargar(supa, base, password, dominio) {
  const id = {}
  const subidas = new Map()
  async function subir(bucket, ruta, archivo) {
    const clave = `${bucket}/${ruta}`
    if (!subidas.has(clave)) {
      await ok(supa.storage.from(bucket).upload(ruta, fs.readFileSync(archivo), { contentType: 'image/jpeg', upsert: true }), `subir ${clave}`)
      subidas.set(clave, supa.storage.from(bucket).getPublicUrl(ruta).data.publicUrl)
    }
    return subidas.get(clave)
  }
  const emailDe = clave => `${clave.replace('-', '.')}@${dominio}`

  console.log('Creando cuentas…')
  for (const [clave, x] of PERSONAS) {
    const { data, error } = await supa.auth.admin.createUser({ email: emailDe(clave), password, email_confirm: true, user_metadata: { full_name: x.nombre } })
    if (error) throw new Error(`crear la cuenta ${emailDe(clave)}: ${error.message}`)
    id[clave] = data.user.id
  }

  console.log('Cargando perfiles…')
  const perfiles = []
  for (const [clave, x] of PERSONAS) {
    const lugar = LUGARES[x.lugar]
    const avatar = x.rol === 'professional' || x.foto ? await subir('avatars', `${id[clave]}/avatar.jpg`, archivoPerfil(clave)) : null
    const bloqueo = x.bloqueado
    perfiles.push({
      id: id[clave], role: x.rol, full_name: x.nombre, email: emailDe(clave), phone: `11 0000-${String(1000 + numero(clave, 9000)).padStart(4, '0')}`,
      dni: x.dni, city: lugar.city, province: lugar.province, address: lugar.calles[numero(clave, lugar.calles.length)],
      latitude: +(lugar.lat + (numero(clave + 'lat', 120) - 60) / 10000).toFixed(6), longitude: +(lugar.lng + (numero(clave + 'lng', 120) - 60) / 10000).toFixed(6),
      professional_title: x.titulo ?? null, description: x.descripcion ?? null, avatar_url: avatar, is_active: true,
      is_premium: premiumEn(clave, 0), is_verified: x.rol === 'professional' ? (x.verificado === null ? null : true) : null,
      is_blocked: !!bloqueo, block_reason: bloqueo?.motivo ?? null, blocked_at: bloqueo ? iso(hace(bloqueo.hace)) : null, blocked_by: bloqueo ? base.superAdmin : null,
      last_seen_at: bloqueo ? iso(hace(bloqueo.hace + 0.5)) : iso(hace(Math.min(x.alta, numero(clave + 'visto', 72) / 24))),
      created_at: iso(hace(x.alta)), updated_at: iso(hace(Math.min(x.alta, 1)))
    })
  }
  await insertar(supa, 'profiles', perfiles)
  const favoritos = []
  for (const [cliente, pros] of Object.entries(FAVORITOS)) pros.forEach((pro, i) => favoritos.push({ client_id: id[cliente], professional_id: id[pro], created_at: iso(hace(Math.min(persona(cliente).alta, persona(pro).alta) * (0.3 + 0.15 * i))) }))
  await insertar(supa, 'favorite_professionals', favoritos)

  console.log('Cargando rubros, acreditaciones y Premium…')
  const servicios = []
  const acreditaciones = []
  const auditoria = []
  for (const p of PROFESIONALES) {
    p.rubros.forEach((r, i) => servicios.push({ professional_id: id[p.clave], category_id: base.rubro[r], created_at: iso(hace(i === 0 ? p.alta : Math.min(p.alta, p.premium?.desde ?? p.alta) - 0.01)) }))
    for (const [i, a] of p.acreditaciones.entries()) {
      const url = await subir('licenses', `${id[p.clave]}/acreditacion-${i + 1}.jpg`, archivoAcreditacion(p.clave, i))
      acreditaciones.push({
        professional_id: id[p.clave], category_id: base.rubro[a.rubro], accreditation_type: a.tipo, accreditation_type_other: a.tipo === 'Otro' ? a.tipoOtro ?? null : null,
        issuing_institution: a.organismo, issuing_institution_other: a.organismo === 'Otro' ? a.organismoOtro : null, professional_title: a.titulo,
        registration_number: a.matricula ?? null, professional_category_number: a.categoria ?? null, issuing_date: dia(a.emision),
        expiration_date: a.vencimiento == null ? null : dia(a.vencimiento), verification_link: null, description: null, license_url: url,
        is_active: a.estado !== 'rechazada', is_checked: a.estado !== 'pendiente', is_expired: a.estado === 'vencida',
        created_at: iso(hace(a.subida)), updated_at: iso(hace(a.estado === 'pendiente' ? a.subida : Math.max(a.subida - 1, 0.5)))
      })
      if (a.estado !== 'pendiente') auditoria.push({ admin_id: base.superAdmin, action: 'review_professional_certification', target_user_id: id[p.clave], details: { rubro: a.rubro, aprobada: a.estado !== 'rechazada' }, created_at: iso(hace(Math.max(a.subida - 1, 0.5))) })
    }
  }
  await insertar(supa, 'professional_services', servicios)
  await insertar(supa, 'certifications', acreditaciones)

  const suscripciones = []
  const pagosPremium = []
  for (const [clave, x] of PERSONAS) {
    if (!x.premium) continue
    const plan = x.rol === 'professional' ? base.planPro : base.planCliente
    suscripciones.push({ user_id: id[clave], plan_id: plan.id, status: x.premium.vencida ? 'expired' : x.premium.cancelada ? 'cancelled' : 'active', starts_at: iso(hace(x.premium.desde)), ends_at: iso(hace(-x.premium.hasta)), created_at: iso(hace(x.premium.desde)) })
    x.premium.pagos.forEach((d, i) => pagosPremium.push({ mp_payment_id: String(9720000000 + pagosPremium.length * 2111 + numero(`${clave}-${i}`, 1000)), user_id: id[clave], plan_id: plan.id, amount: plan.price, created_at: iso(hace(d)) }))
  }
  await insertar(supa, 'user_subscriptions', suscripciones)
  await insertar(supa, 'subscription_payments', pagosPremium)

  console.log('Cargando referidos…')
  const codigos = Object.entries(CODIGOS).map(([clave, code]) => ({ user_id: id[clave], code, created_at: iso(hace(Math.min(persona(clave).alta, 60))) }))
  await insertar(supa, 'referral_codes', codigos)
  const referidos = []
  const beneficios = []
  const bienvenida = {}
  for (const r of REFERIDOS) {
    const t = r.trabajo ? TRABAJOS.find(x => x.clave === r.trabajo) : null
    const refId = randomUUID()
    referidos.push({ id: refId, referrer_id: id[r.invita], referred_id: id[r.invitado], status: t ? 'completed' : 'pending', qualifying_job_id: null, created_at: iso(hace(r.hace)), completed_at: t ? iso(hace(t.confirmado.hace)) : null, _trabajo: r.trabajo })
    const esCliente = persona(r.invitado).rol === 'client'
    const benId = randomUUID()
    bienvenida[r.invitado] = { id: benId, trabajo: r.trabajo, porcentaje: esCliente ? 10 : 100, tipo: esCliente ? 'client_discount' : 'commission_waiver' }
    beneficios.push({ id: benId, user_id: id[r.invitado], referral_id: refId, type: esCliente ? 'client_discount' : 'commission_waiver', reason: 'welcome', percent: esCliente ? 10 : 100, max_amount: 10000, status: t ? 'used' : 'available', expires_at: iso(hace(r.hace - 90)), used_on_job_id: null, used_at: t ? iso(hace(t.pago.hace)) : null, created_at: iso(hace(r.hace)), _trabajo: r.trabajo })
    if (t) {
      const invitaCliente = persona(r.invita).rol === 'client'
      beneficios.push({ id: randomUUID(), user_id: id[r.invita], referral_id: refId, type: invitaCliente ? 'client_discount' : 'commission_waiver', reason: 'referral_reward', percent: invitaCliente ? 10 : 100, max_amount: 10000, status: 'available', expires_at: iso(hace(t.confirmado.hace - 90)), created_at: iso(hace(t.confirmado.hace)) })
    }
  }
  await insertar(supa, 'referrals', referidos.map(({ _trabajo, ...r }) => r))
  await insertar(supa, 'user_benefits', beneficios.map(({ _trabajo, ...b }) => b))

  console.log('Cargando trabajos y fotos…')
  const trabajos = []
  const presupuestos = []
  const aceptados = []
  const pagos = []
  const conversaciones = []
  const mensajes = []
  const galeria = []
  const resenas = []
  const denuncias = []
  const avisos = []
  const jobId = {}
  for (const t of TRABAJOS) {
    const cliente = id[t.cliente]
    const estado = estadoDe(t)
    const lugar = LUGARES[persona(t.cliente).lugar]
    const jid = randomUUID()
    jobId[t.clave] = jid
    const fotos = []
    for (const [i, f] of (t.fotos ?? []).entries()) fotos.push(await subir('job-photos', `${cliente}/seed-${t.clave}-${i + 1}.jpg`, archivoFoto(f)))
    const elegido = t.elegido && t.pago ? id[t.elegido] : null
    const terminadoEn = t.terminado ? hace(t.terminado.hace) : null
    const cierre = []
    if (t.terminado) for (const [i, f] of t.terminado.fotos.entries()) cierre.push(await subir('job-photos', `${elegido}/${jid}/done-${i + 1}.jpg`, archivoFoto(f)))
    const ultimo = Math.min(t.publicado, t.cancelado?.hace ?? Infinity, t.confirmado?.hace ?? Infinity, t.terminado?.hace ?? Infinity, t.pago?.hace ?? Infinity)
    trabajos.push({
      id: jid, client_id: cliente, category_id: base.rubro[t.rubro], title: t.titulo, description: t.descripcion, urgency: t.urgencia,
      address: lugar.calles[numero(t.cliente, lugar.calles.length)], city: lugar.city, province: lugar.province,
      latitude: +(lugar.lat + (numero(t.cliente + 'lat', 120) - 60) / 10000).toFixed(6), longitude: +(lugar.lng + (numero(t.cliente + 'lng', 120) - 60) / 10000).toFixed(6),
      status: estado, selected_professional_id: t.directo ? id[t.directo] : elegido, accepted_quote_id: null,
      cancelled_by: t.cancelado ? (t.cancelado.por === 'profesional' ? elegido : cliente) : null, cancellation_reason: t.cancelado?.motivo ?? null,
      created_at: iso(hace(t.publicado)), updated_at: iso(hace(ultimo)), photos: fotos, is_direct: !!t.directo,
      completion_photos: cierre, completion_message: t.terminado?.mensaje ?? null, finished_at: terminadoEn ? iso(terminadoEn) : null
    })
    let quoteElegido = null
    for (const q of t.presupuestos ?? []) {
      const qid = randomUUID()
      const esElegido = t.pago && q.pro === t.elegido
      if (esElegido) quoteElegido = { id: qid, monto: q.monto }
      let inicio = enArgentina(q.inicio, q.hora)
      if (terminadoEn && inicio > terminadoEn) inicio = new Date(terminadoEn.getTime() - 3 * HORA)
      presupuestos.push({ id: qid, job_id: jid, professional_id: id[q.pro], amount: q.monto, message: q.mensaje, estimated_start_date: iso(inicio), estimated_duration: q.duracion, status: esElegido ? 'accepted' : t.pago || t.cancelado ? 'rejected' : 'pending', created_at: iso(hace(q.enviado)), updated_at: iso(hace(t.pago ? t.pago.hace : q.enviado)) })
    }
    if (t.pago) {
      aceptados.push({ id: jid, quote: quoteElegido.id })
      const fee = premiumEn(t.elegido, t.pago.hace) ? base.comision.premium : base.comision.base
      const comision = Math.round(quoteElegido.monto * fee) / 100
      const ben = Object.values(bienvenida).find(b => b.trabajo === t.clave)
      const descuento = ben ? Math.min(Math.round(quoteElegido.monto * ben.porcentaje) / 100, 10000, comision) : 0
      pagos.push({
        id: randomUUID(), job_id: jid, quote_id: quoteElegido.id, client_id: cliente, professional_id: elegido, amount: quoteElegido.monto,
        discount_amount: descuento, amount_paid: quoteElegido.monto - descuento, platform_fee: comision, professional_net: quoteElegido.monto - comision,
        status: t.cancelado ? 'refunded' : t.confirmado ? 'released' : 'approved', mp_preference_id: `seed-pref-${t.clave}`, mp_payment_id: String(9810000000 + pagos.length * 1373 + numero(t.clave, 1000)),
        mp_payment_type: t.pago.tipo, created_at: iso(hace(t.pago.hace + 0.01)), approved_at: iso(hace(t.pago.hace)),
        released_at: t.confirmado ? iso(hace(t.confirmado.hace)) : null, refunded_at: t.cancelado ? iso(hace(t.cancelado.hace)) : null,
        client_benefit_id: ben?.id ?? null, pro_benefit_id: null, _pro: t.elegido, _hace: t.pago.hace
      })
      const cid = randomUUID()
      const abierto = hace(t.pago.hace)
      conversaciones.push({ id: cid, job_id: jid, client_id: cliente, professional_id: elegido, created_at: iso(abierto) })
      for (const [quien, texto, horas] of t.chat ?? []) {
        const enviado = new Date(abierto.getTime() + horas * HORA)
        mensajes.push({ id: randomUUID(), conversation_id: cid, sender_id: quien === 'c' ? cliente : elegido, body: texto, is_read: AHORA - enviado.getTime() > 12 * HORA, created_at: iso(enviado) })
      }
    }
    if (t.terminado) {
      galeria.push({ professional_id: elegido, job_id: jid, before_photos: fotos, after_photos: cierre, is_visible: true, created_at: iso(terminadoEn) })
      if (t.resenas?.profesional) resenas.push({ job_id: jid, reviewer_id: elegido, reviewed_id: cliente, rating: t.resenas.profesional[0], comment: t.resenas.profesional[1], created_at: iso(new Date(terminadoEn.getTime() + HORA)) })
      if (t.resenas?.cliente) resenas.push({ job_id: jid, reviewer_id: cliente, reviewed_id: elegido, rating: t.resenas.cliente[0], comment: t.resenas.cliente[1], created_at: iso(new Date(hace(t.confirmado.hace).getTime() + 2 * HORA)) })
    }
    if (t.denuncia) {
      const d = t.denuncia
      const autorPro = d.autor === 'profesional'
      const evidencia = d.evidencia ? [await subir('reports', `${autorPro ? elegido : cliente}/seed-${t.clave}.jpg`, archivoFoto(d.evidencia))] : []
      const resuelta = d.resuelta ? { status: 'resolved', reviewed_by: base.superAdmin, reviewed_at: iso(hace(d.resuelta.hace)), admin_notes: d.resuelta.nota } : { status: 'pending' }
      denuncias.push({ reporter_id: autorPro ? elegido : cliente, reported_id: autorPro ? cliente : elegido, type: d.tipo, reason: d.motivo, description: d.descripcion, evidence_urls: evidencia, job_id: jid, created_at: iso(hace(d.hace)), updated_at: iso(hace(d.resuelta?.hace ?? d.hace)), ...resuelta })
      if (d.respuesta) denuncias.push({ reporter_id: autorPro ? cliente : elegido, reported_id: autorPro ? elegido : cliente, type: 'other', reason: RESPUESTA, description: d.respuesta, evidence_urls: [], job_id: jid, created_at: iso(hace(d.hace - 0.2)), updated_at: iso(hace(d.resuelta?.hace ?? d.hace - 0.2)), ...resuelta })
      if (d.resuelta) {
        for (const quien of [cliente, elegido]) avisos.push({ user_id: quien, title: 'Resolvimos la denuncia', message: `Revisamos la denuncia sobre «${t.titulo}». ${d.resuelta.nota}`, type: 'report_resolved', status: 'pending', scheduled_at: iso(hace(d.resuelta.hace)), created_at: iso(hace(d.resuelta.hace)), read_at: d.resuelta.hace > 14 ? iso(hace(d.resuelta.hace - 1)) : null })
        auditoria.push({ admin_id: base.superAdmin, action: 'resolve_job_report', target_user_id: autorPro ? cliente : elegido, details: { job_id: jid, decision: 'release' }, created_at: iso(hace(d.resuelta.hace)) })
      }
    }
  }
  await insertar(supa, 'jobs', trabajos)
  await insertar(supa, 'job_quotes', presupuestos)
  for (const a of aceptados) await ok(supa.from('jobs').update({ accepted_quote_id: a.quote }).eq('id', a.id), 'marcar presupuesto aceptado')
  await insertar(supa, 'job_payments', pagos.map(({ _pro, _hace, ...p }) => p))
  await insertar(supa, 'conversations', conversaciones)
  await insertar(supa, 'messages', mensajes)
  await insertar(supa, 'portfolio_items', galeria)
  await insertar(supa, 'reviews', resenas)
  await insertar(supa, 'reports', denuncias)

  for (const r of referidos.filter(x => x._trabajo)) await ok(supa.from('referrals').update({ qualifying_job_id: jobId[r._trabajo] }).eq('id', r.id), 'marcar trabajo del referido')
  for (const b of beneficios.filter(x => x._trabajo)) await ok(supa.from('user_benefits').update({ used_on_job_id: jobId[b._trabajo] }).eq('id', b.id), 'marcar beneficio usado')

  console.log('Cargando retiros, avisos y registro del equipo…')
  const retiros = []
  const saldo = {}
  for (const pago of pagos.filter(x => x.status === 'released')) saldo[pago._pro] = (saldo[pago._pro] ?? 0) + pago.professional_net
  for (const r of RETIROS) {
    const monto = Math.floor(((saldo[r.pro] ?? 0) * r.parte) / 1000) * 1000
    if (monto <= 0) throw new Error(`El retiro de ${r.pro} da 0: no tiene saldo liberado.`)
    if (r.estado !== 'rejected') saldo[r.pro] -= monto
    const wid = randomUUID()
    const resuelto = r.estado !== 'requested'
    retiros.push({ id: wid, professional_id: id[r.pro], amount: monto, destination: persona(r.pro).retiro, status: r.estado, created_at: iso(hace(r.hace + (resuelto ? 1 : 0))), paid_at: r.estado === 'paid' ? iso(hace(r.hace)) : null, resolved_by: resuelto ? base.superAdmin : null, resolved_at: resuelto ? iso(hace(r.hace)) : null, admin_note: r.nota ?? null })
    if (resuelto) auditoria.push({ admin_id: base.superAdmin, action: 'resolve_withdrawal', target_user_id: id[r.pro], details: { withdrawal_id: wid, status: r.estado }, created_at: iso(hace(r.hace)) })
  }
  await insertar(supa, 'withdrawal_requests', retiros)
  for (const a of AVISOS) avisos.push({ user_id: id[a.para], title: a.titulo, message: a.mensaje, type: 'general', status: 'pending', scheduled_at: iso(hace(a.hace)), created_at: iso(hace(a.hace)), read_at: a.leido ? iso(hace(Math.max(a.hace - 0.5, 0.1))) : null })
  await insertar(supa, 'notification_queue', avisos)
  for (const c of CLIENTES.filter(x => x.bloqueado)) auditoria.push({ admin_id: base.superAdmin, action: 'block_user', target_user_id: id[c.clave], details: { reason: c.bloqueado.motivo }, created_at: iso(hace(c.bloqueado.hace)) })
  if (base.superAdmin) await insertar(supa, 'admin_audit_log', auditoria)
  return { cuentas: PERSONAS.size, trabajos: trabajos.length, presupuestos: presupuestos.length, pagos: pagos.length, mensajes: mensajes.length, resenas: resenas.length, fotos: subidas.size, emailDe }
}

async function main() {
  const errores = validar()
  if (errores.length) {
    console.error('Los datos del seed tienen problemas:\n- ' + errores.join('\n- '))
    process.exit(1)
  }
  console.log(`Datos revisados: ${PERSONAS.size} cuentas y ${TRABAJOS.length} trabajos, sin problemas.`)
  if (MODO === 'validar') return

  const { supa, url, password, dominio } = await conectar()
  const base = await leerBase(supa)
  const { conteos, usuarios, archivos } = await resumenBorrado(supa, base)
  const conservadas = usuarios.filter(u => base.admins.includes(u.id))
  console.log(`\nProyecto: ${url}`)
  console.log(`Se conservan ${conservadas.length} cuentas del backoffice: ${conservadas.map(u => u.email).join(', ')}`)
  console.log('Se conservan roles, rubros, planes y comisión.')
  console.log(`Se borrarían ${usuarios.length - conservadas.length} cuentas, estas filas y estos archivos:`)
  console.log(Object.entries(conteos).filter(([, n]) => n).map(([t, n]) => `  ${t}: ${n}`).join('\n') || '  (no hay filas)')
  console.log(Object.entries(archivos).filter(([, n]) => n).map(([b, n]) => `  bucket ${b}: ${n} archivos`).join('\n') || '  (no hay archivos)')
  if (MODO === 'prueba') {
    console.log('\nModo prueba: no se cambió nada.')
    return
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const respuesta = await rl.question('\nEsto borra lo de arriba y carga los datos del seed. No se puede deshacer. Escribí BORRAR para seguir: ')
  rl.close()
  if (respuesta.trim() !== 'BORRAR') {
    console.log('Cancelado, no se cambió nada.')
    return
  }
  const prueba = await supa.auth.admin.createUser({ email: `seed-prueba-${Date.now()}@${dominio}`, password, email_confirm: true })
  if (prueba.error) throw new Error(`Supabase no deja crear cuentas con @${dominio} (${prueba.error.message}). No se borró nada: probá con otro SEED_EMAIL_DOMAIN.`)
  await supa.auth.admin.deleteUser(prueba.data.user.id)
  tocoLaBase = true
  await borrar(supa, base)
  const r = await cargar(supa, base, password, dominio)
  console.log(`\nListo: ${r.cuentas} cuentas, ${r.trabajos} trabajos, ${r.presupuestos} presupuestos, ${r.pagos} pagos, ${r.mensajes} mensajes, ${r.resenas} reseñas y ${r.fotos} fotos.`)
  console.log('Cuentas para probar (la contraseña es SEED_PASSWORD):')
  for (const [clave, rol] of [['juan-perez', 'cliente con Premium'], ['mariana-silva', 'cliente'], ['martin-gomez', 'profesional con Premium'], ['laura-mendez', 'profesional'], ['lucas-benitez', 'profesional sin verificar']]) console.log(`  ${r.emailDe(clave)}  (${rol})`)
}

export { validar, leerBase, borrar, cargar }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error(`\nError: ${err.message}`)
    console.error(tocoLaBase ? 'La base quedó a medias: corregí el problema y volvé a correr el seed, que empieza borrando.' : 'No se cambió nada en la base.')
    process.exit(1)
  })
}
