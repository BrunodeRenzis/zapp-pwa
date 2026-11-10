// =============================================================================
// Edge Function: create-job-preference
// -----------------------------------------------------------------------------
// Crea la preferencia de MercadoPago para pagar un TRABAJO (modelo garantía:
// la plata entra a la cuenta de Zapp y se libera al profesional cuando el
// cliente confirma que el trabajo está terminado).
//
// Flujo:
//   1. Verifica que quien llama sea el cliente del trabajo (JWT de Supabase).
//   2. Valida trabajo y presupuesto, y lee el monto DESDE LA BASE (nunca del
//      navegador, así no se puede falsear).
//   3. Calcula comisión y neto del profesional, aplica el beneficio por
//      referidos si hay uno disponible, y registra el pago (pending).
//   4. Crea la preferencia y devuelve el init_point.
// El trabajo arranca recién cuando mp-webhook confirma el pago.
// =============================================================================

// @ts-nocheck  -- se ejecuta en Deno (Supabase), no en el TS del proyecto Vue.
// Versión fija: un redeploy no debe cambiar el comportamiento de la librería
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.3'

// Minutos que dura abierto un checkout de MercadoPago
const CHECKOUT_TTL_MIN = 30

// Fecha ISO 8601 con zona horaria explícita, como la pide MercadoPago
const toMpDate = (d: Date) => d.toISOString().replace('Z', '+00:00')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // --- 1. Autenticación ----------------------------------------------------
    const authHeader = req.headers.get('Authorization') ?? ''
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const supabaseAuth = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    // El token va explícito: getUser() sin argumentos depende de la versión de supabase-js
    const token = authHeader.replace(/^Bearer\s+/i, '')
    const { data: { user }, error: userErr } = await supabaseAuth.auth.getUser(token)
    if (userErr || !user) {
      console.error('[create-job-preference] Sesión inválida o vencida:', userErr?.message)
      return json({ error: 'No autenticado' }, 401)
    }

    // return_origin: la dirección de la app desde donde se paga (ver returnOrigin)
    const { job_id, quote_id, return_origin } = await req.json().catch(() => ({}))
    if (!job_id || !quote_id) return json({ error: 'Faltan job_id o quote_id' }, 400)

    const admin = createClient(supabaseUrl, serviceKey)

    // --- 2. Validar trabajo y presupuesto (todo leído del servidor) ----------
    const { data: job } = await admin
      .from('jobs')
      .select('id, title, client_id, status, accepted_quote_id')
      .eq('id', job_id)
      .maybeSingle()
    if (!job) return json({ error: 'Trabajo no encontrado' }, 404)
    if (job.client_id !== user.id) return json({ error: 'No sos el cliente de este trabajo' }, 403)
    if (!['open', 'quoted', 'accepted'].includes(job.status)) {
      return json({ error: 'Este trabajo ya no admite pagos' }, 400)
    }

    const { data: quote } = await admin
      .from('job_quotes')
      .select('id, job_id, professional_id, amount, status')
      .eq('id', quote_id)
      .maybeSingle()
    if (!quote || quote.job_id !== job.id) return json({ error: 'Presupuesto no válido' }, 400)
    if (['rejected', 'withdrawn'].includes(quote.status)) {
      return json({ error: 'El presupuesto ya no está disponible' }, 400)
    }
    if (job.status === 'accepted' && job.accepted_quote_id && job.accepted_quote_id !== quote.id) {
      return json({ error: 'Este trabajo ya tiene otro presupuesto aceptado' }, 400)
    }

    // Evitar cobrar dos veces el mismo trabajo
    const { data: existing } = await admin
      .from('job_payments')
      .select('id, status')
      .eq('job_id', job.id)
      .in('status', ['pending', 'approved', 'released'])
    if (existing?.some((p) => p.status !== 'pending')) {
      return json({ error: 'Este trabajo ya fue pagado' }, 400)
    }

    // --- 3. Montos (misma fórmula que usePlatformFee en el frontend) ---------
    const [{ data: settings }, { data: proProfile }] = await Promise.all([
      admin
        .from('platform_settings')
        .select('platform_fee_percent, premium_fee_percent')
        .limit(1)
        .maybeSingle(),
      admin.from('profiles').select('is_premium, is_blocked').eq('id', quote.professional_id).maybeSingle(),
    ])
    // Bloqueado por el backoffice: no se le paga (la app ya no muestra sus presupuestos sin responder)
    if (proProfile?.is_blocked === true) {
      return json({ error: 'Este profesional no está disponible. Elegí otro presupuesto.' }, 400)
    }
    // Los profesionales Premium pagan una comisión menor
    const feePercent = proProfile?.is_premium === true
      ? Number(settings?.premium_fee_percent ?? 5)
      : Number(settings?.platform_fee_percent ?? 10)

    const amount = Number(quote.amount)
    if (!(amount > 0)) return json({ error: 'El presupuesto no tiene un monto válido' }, 400)

    const fee = Math.round(amount * feePercent) / 100

    // --- Beneficios por referidos: uno solo por trabajo, el del cliente primero.
    // Se marcan como usados cuando el pago se aprueba (trigger en job_payments).
    // Mientras otro checkout está abierto (dura CHECKOUT_TTL_MIN; después MP ya
    // no acepta el pago) su beneficio queda reservado: no se aplica en dos pagos.
    const now = new Date()
    const reservedSince = new Date(now.getTime() - CHECKOUT_TTL_MIN * 60_000).toISOString()
    const { data: openCheckouts } = await admin
      .from('job_payments')
      .select('client_benefit_id, pro_benefit_id')
      .eq('status', 'pending')
      .neq('job_id', job.id)
      .gt('created_at', reservedSince)
      .or(`client_id.eq.${job.client_id},professional_id.eq.${quote.professional_id}`)
    const reserved = new Set(
      (openCheckouts ?? []).flatMap((p) => [p.client_benefit_id, p.pro_benefit_id]).filter(Boolean),
    )

    const findBenefit = async (userId: string, type: string) => {
      const { data } = await admin
        .from('user_benefits')
        .select('id, percent, max_amount')
        .eq('user_id', userId)
        .eq('type', type)
        .eq('status', 'available')
        .gt('expires_at', now.toISOString())
        .order('expires_at', { ascending: true })
        .limit(10)
      return (data ?? []).find((b) => !reserved.has(b.id)) ?? null
    }

    let discount = 0         // lo que el cliente deja de pagar (sale de la comisión)
    let platformFee = fee    // comisión que efectivamente cobra la plataforma
    let clientBenefitId: string | null = null
    let proBenefitId: string | null = null

    const clientBenefit = fee > 0 ? await findBenefit(job.client_id, 'client_discount') : null
    if (clientBenefit) {
      // Tope del beneficio y, además, nunca más que la comisión: la plataforma
      // resigna su comisión pero no pone plata (con Premium la comisión es 5%).
      discount = Math.min(
        Math.round(amount * Number(clientBenefit.percent)) / 100,
        Number(clientBenefit.max_amount),
        fee,
      )
      clientBenefitId = clientBenefit.id
    } else if (fee > 0) {
      const proBenefit = await findBenefit(quote.professional_id, 'commission_waiver')
      if (proBenefit) {
        const waived = Math.min(
          Math.round(fee * Number(proBenefit.percent)) / 100,
          Number(proBenefit.max_amount),
        )
        platformFee = fee - waived
        proBenefitId = proBenefit.id
      }
    }

    const amountPaid = amount - discount
    const net = amount - platformFee

    const paymentData = {
      job_id: job.id,
      quote_id: quote.id,
      client_id: job.client_id,
      professional_id: quote.professional_id,
      amount,
      discount_amount: discount,
      amount_paid: amountPaid,
      platform_fee: platformFee,
      professional_net: net,
      client_benefit_id: clientBenefitId,
      pro_benefit_id: proBenefitId,
      status: 'pending',
      // Momento del último intento: define hasta cuándo queda reservado el beneficio
      created_at: now.toISOString(),
    }

    // Si hay un intento anterior sin pagar, lo reutilizamos
    const pending = existing?.find((p) => p.status === 'pending')
    let paymentId: string
    if (pending) {
      const { error } = await admin.from('job_payments').update(paymentData).eq('id', pending.id)
      if (error) throw error
      paymentId = pending.id
    } else {
      const { data: inserted, error } = await admin
        .from('job_payments')
        .insert(paymentData)
        .select('id')
        .single()
      if (error) throw error
      paymentId = inserted.id
    }

    // --- 4. Preferencia de MercadoPago ---------------------------------------
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')!
    const frontendUrl = returnOrigin(return_origin)
    // MercadoPago solo acepta auto_return con back_urls HTTPS. En localhost se omite.
    const isHttps = frontendUrl.startsWith('https://')
    const base = `${frontendUrl}/client/jobs/${job.id}`

    const preferenceBody = {
      items: [
        {
          title: `Trabajo: ${job.title}`,
          quantity: 1,
          unit_price: amountPaid,
          currency_id: 'ARS',
        },
      ],
      back_urls: {
        success: `${base}/paid/${quote.id}`,
        pending: `${base}/payment-pending/${quote.id}`,
        failure: `${base}/payment-failed/${quote.id}`,
      },
      ...(isHttps ? { auto_return: 'approved' } : {}),
      // El checkout vence a los CHECKOUT_TTL_MIN: después MP no acepta el pago y se
      // libera la reserva del beneficio.
      expires: true,
      expiration_date_from: toMpDate(now),
      expiration_date_to: toMpDate(new Date(now.getTime() + CHECKOUT_TTL_MIN * 60_000)),
      // "job:<id>" le indica a mp-webhook que es un pago de trabajo
      external_reference: `job:${paymentId}`,
      metadata: { kind: 'job', job_payment_id: paymentId, job_id: job.id },
      notification_url: `${supabaseUrl}/functions/v1/mp-webhook`,
    }

    const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(preferenceBody),
    })

    const preference = await mpRes.json()
    if (!mpRes.ok) {
      return json({ error: 'MercadoPago rechazó la preferencia', detail: preference }, 502)
    }

    await admin.from('job_payments').update({ mp_preference_id: preference.id }).eq('id', paymentId)

    return json({ init_point: preference.init_point, preference_id: preference.id })
  } catch (e) {
    return json({ error: 'Error interno', detail: String(e) }, 500)
  }
})

// Dirección a la que vuelve MercadoPago: la de la app desde donde se pagó, así cada uno vuelve a su
// propia sesión (la sesión se guarda por dirección: localhost:5173 no es lo mismo que :5174, ni que
// 127.0.0.1, la IP de la red o ngrok). Solo se acepta si es conocida; si no, FRONTEND_URL.
// RETURN_ORIGINS (secreto opcional): más direcciones permitidas, separadas por coma (ej. la de producción).
function returnOrigin(requested: unknown): string {
  const fallback = (Deno.env.get('FRONTEND_URL') ?? 'http://localhost:5173').replace(/\/+$/, '')
  if (typeof requested !== 'string') return fallback
  let url: URL
  try { url = new URL(requested) } catch { return fallback }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return fallback
  const host = url.hostname
  const known = [fallback, ...(Deno.env.get('RETURN_ORIGINS') ?? '').split(',')]
    .map((o) => { try { return new URL(o.trim()).origin } catch { return '' } })
    .filter(Boolean)
  const local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
  // IP de la red de la casa (para probar desde el celular)
  const lan = /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(host)
  const ngrok = url.protocol === 'https:' && /\.(ngrok-free\.app|ngrok-free\.dev|ngrok\.app|ngrok\.io)$/.test(host)
  return local || lan || ngrok || known.includes(url.origin) ? url.origin : fallback
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
