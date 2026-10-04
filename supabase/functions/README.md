# Edge Functions — Integración MercadoPago (Premium)

Pieza server-side de la integración de pagos. Reemplaza al backend Laravel del
final de referencia: acá el **Access Token secreto** de MercadoPago vive seguro
(nunca en el frontend).

## Functions

| Function | Rol | Estado |
|---|---|---|
| `create-preference` | Crea la preferencia de Checkout Pro y devuelve el `init_point` | ✅ |
| `mp-webhook` | Recibe la notificación de MP, verifica el pago y activa la suscripción server-side | ✅ |

## ⚠️ `mp-webhook`: desactivar la verificación de JWT

MercadoPago NO manda un JWT de Supabase, así que si la verificación está activa, MP
recibe 401 y la notificación nunca llega al código. Hay que **desactivarla solo para
esta función**:

- Dashboard: Edge Functions → `mp-webhook` → **Settings** → **Enforce JWT verification = OFF**.
- (CLI: en `supabase/config.toml` → `[functions.mp-webhook]` → `verify_jwt = false`.)

`create-preference` SÍ mantiene la verificación activada (la llama el frontend con el JWT del usuario).

El `notification_url` ya apunta a `${SUPABASE_URL}/functions/v1/mp-webhook` (seteado en
`create-preference`), así que no hace falta tocar la preferencia. Opcional: configurar el
webhook también en el panel de MP (Webhooks) para obtener la clave de firma `x-signature`.

## Secrets que necesita `create-preference`

Se cargan en Supabase (NO en el `.env` del frontend):

| Secret | De dónde sale |
|---|---|
| `MERCADOPAGO_ACCESS_TOKEN` | Credenciales de **prueba** de MP (empieza con `TEST-`) |
| `FRONTEND_URL` | URL del frontend para las `back_urls` (ej. `http://localhost:5173`) |

> `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta
> Supabase automáticamente; no hay que cargarlos.

## Despliegue (sin Docker)

```bash
# 1. Instalar el CLI (elegí UNO):
#    scoop:  scoop install supabase
#    npm:    npm i -g supabase   (o usar con npx)

# 2. Loguearse y vincular el proyecto
supabase login
supabase link --project-ref gsdloypnhwsagdkkiwwo

# 3. Cargar los secrets
supabase secrets set MERCADOPAGO_ACCESS_TOKEN=TEST-xxxxxxxx
supabase secrets set FRONTEND_URL=http://localhost:5173

# 4. Desplegar
supabase functions deploy create-preference
```

Deploy no requiere Docker. Docker solo hace falta para `supabase functions serve`
(pruebas 100% locales), que por ahora no usamos.

## Cómo lo llama el frontend

```ts
const { data } = await supabase.functions.invoke('create-preference', {
  body: { plan_id: premiumPlanId },
})
window.location.href = data.init_point   // redirige a MercadoPago
```
