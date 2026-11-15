// @ts-nocheck
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.3'

Deno.serve(async (req) => {
  try {
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')!
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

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

    if (type && type !== 'payment') return new Response('ignored', { status: 200 })
    if (!paymentId) return new Response('no payment id', { status: 200 })

    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!mpRes.ok) return new Response('payment not found', { status: 200 })
    const payment = await mpRes.json()

    if (payment.status !== 'approved') return new Response('not approved', { status: 200 })

    const admin = createClient(supabaseUrl, serviceKey)
    const ref = String(payment.external_reference ?? '')

    if (ref.startsWith('job:')) {
      await handleJobPayment(admin, payment, ref.slice('job:'.length), accessToken)
    } else {
      await handleSubscriptionPayment(admin, payment, ref)
    }

    return new Response('ok', { status: 200 })
  } catch (e) {
    console.error('[mp-webhook] No se pudo procesar la notificación de MercadoPago (la va a reintentar):', e)
    return new Response('error', { status: 500 })
  }
})

async function handleSubscriptionPayment(admin, payment, ref: string) {
  const [refUser, refPlan] = ref.includes(':') ? ref.split(':') : []
  const userId = refUser ?? payment.metadata?.user_id
  const planId = refPlan ?? payment.metadata?.plan_id
  if (!userId || !planId) {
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

  if (row.mp_payment_id && row.mp_payment_id !== String(payment.id)) {
    await refundMpPayment(payment.id, accessToken, `refund-dup-${payment.id}`)
    console.log(`[mp-webhook] Pago duplicado ${payment.id} del pago de trabajo ${row.id}: se reembolsó`)
    return
  }

  if (row.status === 'released' || row.status === 'refunded') return

  if (Math.abs(Number(payment.transaction_amount) - Number(row.amount_paid)) > 0.01) {
    console.error(`[mp-webhook] El monto pagado no coincide con el del pago de trabajo ${row.id}`)
    return
  }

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

  if (job.status === 'cancelled') {
    await refundMpPayment(payment.id, accessToken, `refund-${row.id}`)
    await admin
      .from('job_payments')
      .update({ status: 'refunded', refunded_at: new Date().toISOString() })
      .eq('id', row.id)
    console.log(`[mp-webhook] Trabajo ${row.job_id} cancelado: el pago ${payment.id} se reembolsó`)
    return
  }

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

  await admin.from('job_quotes').update({ status: 'accepted' }).eq('id', row.quote_id)
  await admin.from('job_quotes').update({ status: 'rejected' }).eq('job_id', row.job_id).neq('id', row.quote_id)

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
