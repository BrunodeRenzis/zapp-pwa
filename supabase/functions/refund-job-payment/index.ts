// =============================================================================
// Edge Function: refund-job-payment
// -----------------------------------------------------------------------------
// Reembolsa por MercadoPago el pago de un trabajo CANCELADO, siempre que la
// plata siga en garantía (status 'approved'). Un pago ya liberado al
// profesional ('released') no se reembolsa por acá.
//
// La llama el frontend después de cancelar un trabajo. La pueden invocar el
// cliente o el profesional del trabajo, o un admin del backoffice (al resolver
// una denuncia con devolución, ver supabase/sql/15).
// =============================================================================

// @ts-nocheck  -- se ejecuta en Deno (Supabase), no en el TS del proyecto Vue.
// Versión fija: un redeploy no debe cambiar el comportamiento de la librería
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
      console.error('[refund-job-payment] Sesión inválida o vencida:', userErr?.message)
      return json({ error: 'No autenticado' }, 401)
    }

    const { job_id } = await req.json().catch(() => ({}))
    if (!job_id) return json({ error: 'Falta job_id' }, 400)

    const admin = createClient(supabaseUrl, serviceKey)

    // --- 2. Validaciones -----------------------------------------------------
    const { data: job } = await admin
      .from('jobs')
      .select('id, client_id, selected_professional_id, status')
      .eq('id', job_id)
      .maybeSingle()
    if (!job) return json({ error: 'Trabajo no encontrado' }, 404)
    if (user.id !== job.client_id && user.id !== job.selected_professional_id) {
      // Un admin del backoffice también puede (misma función is_admin que usa el backoffice)
      const { data: esAdmin } = await admin.rpc('is_admin', { uid: user.id })
      if (!esAdmin) return json({ error: 'No participás de este trabajo' }, 403)
    }
    if (job.status !== 'cancelled') {
      return json({ error: 'Solo se reembolsan trabajos cancelados' }, 400)
    }

    const { data: payment } = await admin
      .from('job_payments')
      .select('id, mp_payment_id')
      .eq('job_id', job.id)
      .eq('status', 'approved')
      .maybeSingle()
    if (!payment) return json({ refunded: false, reason: 'No hay pago en garantía' })
    if (!payment.mp_payment_id) return json({ error: 'El pago no tiene ID de MercadoPago' }, 400)

    // --- 3. Reembolso total en MercadoPago -----------------------------------
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')!
    const mpRes = await fetch(
      `https://api.mercadopago.com/v1/payments/${payment.mp_payment_id}/refunds`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          // Evita reembolsar dos veces si la llamada se repite
          'X-Idempotency-Key': `refund-${payment.id}`,
        },
        body: '{}',
      },
    )
    if (!mpRes.ok) {
      const detail = await mpRes.json().catch(() => null)
      return json({ error: 'MercadoPago rechazó el reembolso', detail }, 502)
    }

    await admin
      .from('job_payments')
      .update({ status: 'refunded', refunded_at: new Date().toISOString() })
      .eq('id', payment.id)

    return json({ refunded: true })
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
