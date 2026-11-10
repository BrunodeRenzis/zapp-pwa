// =============================================================================
// Edge Function: create-preference
// -----------------------------------------------------------------------------
// Equivalente al CheckoutController::iniciar() del final de referencia (Laravel).
// Crea una "preferencia" de MercadoPago (Checkout Pro) del lado del servidor,
// porque el ACCESS TOKEN es SECRETO y no puede vivir en el frontend.
//
// Flujo:
//   1. Verifica que quien llama esté autenticado (JWT de Supabase).
//   2. Lee el plan desde la tabla `plans` con service role (precio autoritativo:
//      así el usuario no puede falsear el monto desde el navegador).
//   3. Crea la preferencia en la API de MercadoPago.
//   4. Devuelve { init_point, preference_id } para redirigir al usuario.
//
// Estado: BORRADOR. Falta cargar los secrets y desplegar (ver supabase/functions/README.md).
// =============================================================================

// @ts-nocheck  -- se ejecuta en Deno (Supabase), no en el TS del proyecto Vue.
// Versión fija: un redeploy no debe cambiar el comportamiento de la librería
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.3'

// --- CORS: la function vive en *.supabase.co, distinto dominio que la app ---
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  // Preflight CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // --- 1. Autenticación: identificar al usuario por su JWT ------------------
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
      console.error('[create-preference] Sesión inválida o vencida:', userErr?.message)
      return json({ error: 'No autenticado' }, 401)
    }

    // --- 2. Leer el plan con service role (precio confiable) ------------------
    // return_origin: la dirección de la app desde donde se paga (ver returnOrigin)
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

    // --- 3. Crear la preferencia en MercadoPago ------------------------------
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')!
    const frontendUrl = returnOrigin(return_origin)
    // MercadoPago solo acepta auto_return con back_urls HTTPS. En localhost se omite.
    const isHttps = frontendUrl.startsWith('https://')

    // external_reference: "userId:planId" para que un futuro webhook sepa a
    // quién activar el premium (deja el camino preparado sin implementarlo aún).
    const externalReference = `${user.id}:${plan.id}`

    const preferenceBody = {
      items: [
        {
          title: `Suscripción ${plan.name}`,
          quantity: 1,
          unit_price: Number(plan.price), // OJO: verificar unidad de `price` (ARS enteros vs centavos)
          currency_id: 'ARS',
        },
      ],
      // No fijamos `payer`: MP usa los datos del usuario logueado en el checkout.
      // (Fijar payer.email con un mail distinto al del comprador traba el botón "Pagar".)
      back_urls: {
        success: `${frontendUrl}/plans/checkout/success`,
        pending: `${frontendUrl}/plans/checkout/pending`,
        failure: `${frontendUrl}/plans/checkout/failure`,
      },
      ...(isHttps ? { auto_return: 'approved' } : {}),
      external_reference: externalReference,
      metadata: { user_id: user.id, plan_id: plan.id },
      // Preparado para el webhook (fase 2): MP notificará acá los pagos.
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

    // --- 4. Devolver el punto de inicio del checkout -------------------------
    return json({
      init_point: preference.init_point,
      preference_id: preference.id,
    })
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
