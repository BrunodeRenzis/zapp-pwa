// @ts-nocheck
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.3'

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
    const authHeader = req.headers.get('Authorization') ?? ''
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const supabaseAuth = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const token = authHeader.replace(/^Bearer\s+/i, '')
    const { data: { user }, error: userErr } = await supabaseAuth.auth.getUser(token)
    if (userErr || !user) {
      console.error('[create-preference] Sesión inválida o vencida:', userErr?.message)
      return json({ error: 'No autenticado' }, 401)
    }

    const { plan_id, return_origin } = await req.json().catch(() => ({}))
    if (!plan_id) {
      return json({ error: 'Falta plan_id' }, 400)
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey)
    const { data: plan, error: planErr } = await supabaseAdmin
      .from('plans')
      .select('id, name, price, is_active')
      .eq('id', plan_id)
      .maybeSingle()

    if (planErr || !plan) {
      return json({ error: 'Plan no encontrado' }, 404)
    }
    if (!plan.is_active || plan.price <= 0) {
      return json({ error: 'Plan no disponible para pago' }, 400)
    }

    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')!
    const frontendUrl = returnOrigin(return_origin)
    const isHttps = frontendUrl.startsWith('https://')

    const externalReference = `${user.id}:${plan.id}`

    const preferenceBody = {
      items: [
        {
          title: `Suscripción ${plan.name}`,
          quantity: 1,
          unit_price: Number(plan.price),
          currency_id: 'ARS',
        },
      ],
      back_urls: {
        success: `${frontendUrl}/plans/checkout/success`,
        pending: `${frontendUrl}/plans/checkout/pending`,
        failure: `${frontendUrl}/plans/checkout/failure`,
      },
      ...(isHttps ? { auto_return: 'approved' } : {}),
      external_reference: externalReference,
      metadata: { user_id: user.id, plan_id: plan.id },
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

    return json({
      init_point: preference.init_point,
      preference_id: preference.id,
    })
  } catch (e) {
    return json({ error: 'Error interno', detail: String(e) }, 500)
  }
})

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
