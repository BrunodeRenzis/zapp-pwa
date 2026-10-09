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
//   3. Calcula comisión y neto del profesional y registra el pago (pending).
//   4. Crea la preferencia y devuelve el init_point.
// El trabajo arranca recién cuando mp-webhook confirma el pago.
// =============================================================================

// @ts-nocheck  -- se ejecuta en Deno (Supabase), no en el TS del proyecto Vue.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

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
    const { data: { user }, error: userErr } = await supabaseAuth.auth.getUser()
    if (userErr || !user) return json({ error: 'No autenticado' }, 401)

    const { job_id, quote_id } = await req.json().catch(() => ({}))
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
    const { data: settings } = await admin
      .from('platform_settings')
      .select('platform_fee_percent')
      .limit(1)
      .maybeSingle()
    const feePercent = Number(settings?.platform_fee_percent ?? 10)

    const amount = Number(quote.amount)
    if (!(amount > 0)) return json({ error: 'El presupuesto no tiene un monto válido' }, 400)

    const discount = 0 // Etapa 3 (referidos): descuento del cliente
    const amountPaid = amount - discount
    const fee = Math.round(amount * feePercent) / 100
    const net = amount - fee

    const paymentData = {
      job_id: job.id,
      quote_id: quote.id,
      client_id: job.client_id,
      professional_id: quote.professional_id,
      amount,
      discount_amount: discount,
      amount_paid: amountPaid,
      platform_fee: fee,
      professional_net: net,
      status: 'pending',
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
    const frontendUrl = Deno.env.get('FRONTEND_URL') ?? 'http://localhost:5173'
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

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
