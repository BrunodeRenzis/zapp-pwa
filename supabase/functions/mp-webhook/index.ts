// =============================================================================
// Edge Function: mp-webhook
// -----------------------------------------------------------------------------
// Confirmación server-to-server de MercadoPago.
// MP llama a esta función (notification_url) cuando un pago cambia de estado.
// A diferencia de la back_url (que depende del navegador y es falseable), acá:
//   1. Recibimos el aviso de MP.
//   2. Consultamos el pago REAL en la API de MP (fuente de verdad).
//   3. Si está aprobado, actuamos con service role (sin RLS):
//      - Suscripción (external_reference "userId:planId") → activa el premium.
//      - Trabajo (external_reference "job:<job_payment_id>") → marca el pago en
//        garantía, arranca el trabajo y abre el chat.
//
// IMPORTANTE: esta función debe tener la verificación de JWT DESACTIVADA
// (Settings → Enforce JWT verification = OFF), porque MP no manda un JWT de
// Supabase. Ver supabase/functions/README.md.
// =============================================================================

// @ts-nocheck  -- se ejecuta en Deno (Supabase), no en el TS del proyecto Vue.
// Versión fija: un redeploy no debe cambiar el comportamiento de la librería
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.3'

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

    // --- 3. Solo actuamos sobre pagos aprobados ------------------------------
    if (payment.status !== 'approved') return new Response('not approved', { status: 200 })

    const admin = createClient(supabaseUrl, serviceKey)
    const ref = String(payment.external_reference ?? '')

    // --- 4. ¿Pago de un trabajo o de una suscripción? ------------------------
    if (ref.startsWith('job:')) {
      await handleJobPayment(admin, payment, ref.slice('job:'.length), accessToken)
    } else {
      await handleSubscriptionPayment(admin, payment, ref)
    }

    return new Response('ok', { status: 200 })

    // NOTA DE HARDENING (opcional, producción): validar la firma `x-signature`
    // que manda MP usando la clave secreta del webhook (panel de MP) antes de
    // confiar en la notificación. Hoy nos apoyamos en que consultamos el pago
    // real a MP, así que solo actuamos sobre pagos aprobados que existen.
  } catch (e) {
    console.error('[mp-webhook] No se pudo procesar la notificación de MercadoPago (la va a reintentar):', e)
    // 500 → MP reintenta (nuestras escrituras son idempotentes, así que es seguro).
    return new Response('error', { status: 500 })
  }
})

// -----------------------------------------------------------------------------
// Suscripción Premium: external_reference = "userId:planId"
// Cada pago suma 30 días (renovar antes de vencer no pierde días). La lógica
// vive en la función SQL apply_subscription_payment: corre en una transacción
// e ignora pagos ya aplicados, así un reintento de MP no suma el período dos veces.
// -----------------------------------------------------------------------------
async function handleSubscriptionPayment(admin, payment, ref: string) {
  const [refUser, refPlan] = ref.includes(':') ? ref.split(':') : []
  const userId = refUser ?? payment.metadata?.user_id
  const planId = refPlan ?? payment.metadata?.plan_id
  if (!userId || !planId) {
    // No debería pasar: create-preference siempre manda usuario y plan. El usuario
    // pagó, así que no se ignora: el error queda en los logs (500) y MP reintenta.
    // Si persiste, hay que activarlo a mano.
    throw new Error(`Pago de Premium ${payment.id} sin usuario o plan (external_reference/metadata)`)
  }

  const { data: applied, error } = await admin.rpc('apply_subscription_payment', {
    p_mp_payment_id: String(payment.id),
    p_user_id: userId,
    p_plan_id: planId,
    p_amount: Number(payment.transaction_amount),
  })
  if (error) throw error

  console.log(applied
    ? `[mp-webhook] Premium activado o renovado para el usuario ${userId} (pago ${payment.id})`
    : `[mp-webhook] El pago ${payment.id} ya estaba aplicado`)
}

// -----------------------------------------------------------------------------
// Trabajo: external_reference = "job:<job_payment_id>"
// Reemplaza al pago SIMULADO que antes hacía el frontend.
// -----------------------------------------------------------------------------
async function handleJobPayment(admin, payment, jobPaymentId: string, accessToken: string) {
  const { data: row, error } = await admin
    .from('job_payments')
    .select('*')
    .eq('id', jobPaymentId)
    .maybeSingle()
  if (error) throw error
  if (!row) {
    console.warn(`[mp-webhook] No existe el pago de trabajo ${jobPaymentId} (job_payments)`)
    return
  }

  // Pago duplicado: el trabajo ya se pagó con OTRO pago de MP (ej. un pago
  // pendiente que se acreditó después de que el cliente volvió a pagar).
  if (row.mp_payment_id && row.mp_payment_id !== String(payment.id)) {
    await refundMpPayment(payment.id, accessToken, `refund-dup-${payment.id}`)
    console.log(`[mp-webhook] Pago duplicado ${payment.id} del pago de trabajo ${row.id}: se reembolsó`)
    return
  }

  // Ya liberado o reembolsado: nada que hacer
  if (row.status === 'released' || row.status === 'refunded') return

  // El monto cobrado tiene que coincidir con el que calculamos al crear la preferencia
  if (Math.abs(Number(payment.transaction_amount) - Number(row.amount_paid)) > 0.01) {
    console.error(`[mp-webhook] El monto pagado no coincide con el del pago de trabajo ${row.id}`)
    return
  }

  // 1. El pago queda en garantía
  if (row.status === 'pending') {
    const { error: upErr } = await admin
      .from('job_payments')
      .update({
        status: 'approved',
        mp_payment_id: String(payment.id),
        mp_payment_type: payment.payment_type_id ?? null,
        approved_at: new Date().toISOString(),
      })
      .eq('id', row.id)
    if (upErr) throw upErr
  }

  const { data: job, error: jobErr } = await admin
    .from('jobs')
    .select('id, status')
    .eq('id', row.job_id)
    .maybeSingle()
  if (jobErr) throw jobErr
  if (!job) return

  // Si el trabajo se canceló mientras el cliente pagaba, devolvemos la plata.
  if (job.status === 'cancelled') {
    await refundMpPayment(payment.id, accessToken, `refund-${row.id}`)
    await admin
      .from('job_payments')
      .update({ status: 'refunded', refunded_at: new Date().toISOString() })
      .eq('id', row.id)
    console.log(`[mp-webhook] Trabajo ${row.job_id} cancelado: el pago ${payment.id} se reembolsó`)
    return
  }

  // 2. Arrancar el trabajo con el presupuesto pagado
  if (job.status !== 'in_progress' && job.status !== 'completed') {
    const { error: startErr } = await admin
      .from('jobs')
      .update({
        status: 'in_progress',
        selected_professional_id: row.professional_id,
        accepted_quote_id: row.quote_id,
      })
      .eq('id', row.job_id)
    if (startErr) throw startErr
  }

  // 3. Aceptar el presupuesto pagado y rechazar el resto
  await admin.from('job_quotes').update({ status: 'accepted' }).eq('id', row.quote_id)
  await admin.from('job_quotes').update({ status: 'rejected' }).eq('job_id', row.job_id).neq('id', row.quote_id)

  // 4. Abrir el chat (si todavía no existe)
  const { data: conv } = await admin
    .from('conversations')
    .select('id')
    .eq('job_id', row.job_id)
    .limit(1)
  if (!conv || conv.length === 0) {
    const { error: convErr } = await admin.from('conversations').insert({
      job_id: row.job_id,
      client_id: row.client_id,
      professional_id: row.professional_id,
    })
    if (convErr) throw convErr
  }

  console.log(`[mp-webhook] Trabajo ${row.job_id} pagado (pago ${payment.id}): la plata queda en garantía`)
}

// Reembolso total de un pago en MercadoPago. La idempotency key evita
// reembolsar dos veces si MP reintenta la notificación.
async function refundMpPayment(paymentId: string | number, accessToken: string, idempotencyKey: string) {
  const res = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}/refunds`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'X-Idempotency-Key': idempotencyKey,
    },
    body: '{}',
  })
  if (!res.ok) throw new Error(`No se pudo reembolsar el pago ${paymentId}`)
}
