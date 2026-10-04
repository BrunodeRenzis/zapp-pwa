// =============================================================================
// Edge Function: mp-webhook
// -----------------------------------------------------------------------------
// Confirmación server-to-server de MercadoPago (fase 2).
// MP llama a esta función (notification_url) cuando un pago cambia de estado.
// A diferencia de la back_url (que depende del navegador y es falseable), acá:
//   1. Recibimos el aviso de MP.
//   2. Consultamos el pago REAL en la API de MP (fuente de verdad).
//   3. Si está aprobado, activamos el premium con service role (sin RLS).
//
// IMPORTANTE: esta función debe tener la verificación de JWT DESACTIVADA
// (Settings → Enforce JWT verification = OFF), porque MP no manda un JWT de
// Supabase. Ver supabase/functions/README.md.
// =============================================================================

// @ts-nocheck  -- se ejecuta en Deno (Supabase), no en el TS del proyecto Vue.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  try {
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')!
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    // --- 1. Obtener tipo + id del pago (MP manda por query y/o body JSON) -----
    const url = new URL(req.url)
    let type = url.searchParams.get('type') ?? url.searchParams.get('topic')
    let paymentId = url.searchParams.get('data.id') ?? url.searchParams.get('id')

    if (!paymentId) {
      const body = await req.json().catch(() => null)
      if (body) {
        type = type ?? body.type ?? body.topic
        paymentId = body?.data?.id ?? body?.id ?? null
      }
    }

    // Solo nos interesan notificaciones de pago (ignoramos merchant_order, etc.)
    if (type && type !== 'payment') return new Response('ignored', { status: 200 })
    if (!paymentId) return new Response('no payment id', { status: 200 })

    // --- 2. Consultar el pago real en MercadoPago ----------------------------
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!mpRes.ok) return new Response('payment not found', { status: 200 })
    const payment = await mpRes.json()

    // --- 3. Solo activamos si el pago está aprobado --------------------------
    if (payment.status !== 'approved') return new Response('not approved', { status: 200 })

    // --- 4. Identificar usuario y plan (external_reference = "userId:planId") -
    const ref = String(payment.external_reference ?? '')
    const [refUser, refPlan] = ref.includes(':') ? ref.split(':') : []
    const userId = refUser ?? payment.metadata?.user_id
    const planId = refPlan ?? payment.metadata?.plan_id
    if (!userId) return new Response('no user ref', { status: 200 })

    // --- 5. Activar premium (service role, sin RLS) --------------------------
    const admin = createClient(supabaseUrl, serviceKey)

    // 5a. Suscripción activa (fuente de verdad de los límites del plan)
    if (planId) {
      const now = new Date()
      const ends = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) // +30 días
      const sub = {
        user_id: userId,
        plan_id: planId,
        status: 'active',
        starts_at: now.toISOString(),
        ends_at: ends.toISOString(),
      }
      // Evitar duplicados: si ya tiene suscripción, la actualizamos.
      const { data: existing } = await admin
        .from('user_subscriptions')
        .select('id')
        .eq('user_id', userId)
        .limit(1)

      if (existing && existing.length > 0) {
        await admin.from('user_subscriptions').update(sub).eq('id', existing[0].id)
      } else {
        await admin.from('user_subscriptions').insert(sub)
      }
    }

    // 5b. Flag de premium en el perfil
    await admin.from('profiles').update({ is_premium: true }).eq('id', userId)

    console.log(`[mp-webhook] premium activado para user ${userId} (pago ${paymentId})`)
    return new Response('ok', { status: 200 })

    // NOTA DE HARDENING (opcional, producción): validar la firma `x-signature`
    // que manda MP usando la clave secreta del webhook (panel de MP) antes de
    // confiar en la notificación. Hoy nos apoyamos en que consultamos el pago
    // real a MP, así que solo actuamos sobre pagos aprobados que existen.
  } catch (e) {
    console.error('[mp-webhook] error:', e)
    // 500 → MP reintenta (nuestras escrituras son idempotentes, así que es seguro).
    return new Response('error', { status: 500 })
  }
})
