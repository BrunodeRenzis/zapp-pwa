# Edge Functions — Integración MercadoPago

Pieza server-side de la integración de pagos. Reemplaza al backend Laravel del
final de referencia: acá el **Access Token secreto** de MercadoPago vive seguro
(nunca en el frontend).

> El código de este directorio es la copia versionada. Si se despliega desde el
> editor web de Supabase (copiar y pegar), hay que mantener ambos lados en sync.

## Functions

| Function | Rol | JWT |
|---|---|---|
| `create-preference` | Preferencia de la **suscripción Premium** | ✅ ON |
| `create-job-preference` | Preferencia del **pago de un trabajo** (modelo garantía) | ✅ ON |
| `refund-job-payment` | Reembolsa el pago de un trabajo **cancelado** (si sigue en garantía). La llaman el cliente, el profesional o un admin del backoffice | ✅ ON |
| `create-admin` | Da acceso al **backoffice**: agrega el rol `admin` o, si el email no tiene cuenta, manda la invitación para crear la contraseña. Solo la usa un `super_admin` vigente | ✅ ON |
| `mp-webhook` | Recibe la notificación de MP, verifica el pago y actúa server-side | ❌ **OFF** |

Todas menos `mp-webhook` las llama el frontend con el JWT del usuario, por eso mantienen
la verificación activada (es el valor por defecto).

## ⚠️ `mp-webhook`: desactivar la verificación de JWT

MercadoPago NO manda un JWT de Supabase, así que si la verificación está activa, MP
recibe 401 y la notificación nunca llega al código. Hay que **desactivarla solo para
esta función**:

- Dashboard: Edge Functions → `mp-webhook` → **Settings** → **Enforce JWT verification = OFF**.
- (CLI: en `supabase/config.toml` → `[functions.mp-webhook]` → `verify_jwt = false`.)

El webhook distingue el tipo de pago por el `external_reference`:
- `userId:planId` → suscripción: activa el premium.
- `job:<job_payment_id>` → trabajo: marca el pago en garantía, arranca el trabajo y abre el chat.

Opcional: configurar el webhook también en el panel de MP (Webhooks) para obtener la
clave de firma `x-signature`.

## Pagos de trabajos (modelo garantía)

1. `create-job-preference` registra el pago en `job_payments` (`pending`) con el monto
   leído de la base, la comisión y el neto del profesional. Si hay un beneficio por
   referidos disponible (`user_benefits`), aplica uno solo: primero el descuento del
   cliente; si no hay, el trabajo sin comisión del profesional. No cobra si el
   profesional está bloqueado desde el backoffice.
2. `mp-webhook` confirma el pago → `approved` (en garantía) → trabajo `in_progress`.
3. Cuando el cliente confirma que el trabajo terminó, un trigger lo pasa a `released`
   (disponible en "Mis ganancias").
4. Si se cancela antes, `refund-job-payment` lo reembolsa → `refunded`.
   Si hay una denuncia, el equipo la resuelve desde el backoffice (`admin_resolve_job_report`, ver `supabase/sql/15`): libera el pago o cancela el trabajo y lo reembolsa con esta misma función.
   Si el reembolso falla (el trabajo queda cancelado con el pago en `approved`), el backoffice lo muestra como "Reembolso pendiente" en Pagos y comisiones, con un botón para reintentarlo.
5. El profesional pide el retiro (`request_withdrawal`) y alguien de Zapp transfiere
   desde MP y lo marca como transferido (o lo rechaza) desde la pantalla Retiros del
   backoffice (`admin_resolve_withdrawal`, ver `supabase/sql/16`).

Los cambios de base de datos (tablas, triggers, funciones y su orden de ejecución)
están documentados en **`supabase/sql/README.md`**.

> La versión de `supabase-js` está fijada en las funciones (`@2.117.3`): un redeploy
> no debe cambiar el comportamiento de la librería. Para actualizarla, cambiarla en las
> cinco y probar.

## Secrets

Se cargan en Supabase (NO en el `.env` del frontend). Son del proyecto, así que todas
las functions los ven:

| Secret | De dónde sale |
|---|---|
| `MERCADOPAGO_ACCESS_TOKEN` | Access Token del **Seller Test User** (cuentas de prueba de MP) |
| `FRONTEND_URL` | URL del frontend por defecto para las `back_urls` (HTTPS para que funcione `auto_return`). La app manda su propia dirección (`return_origin`) y MercadoPago vuelve ahí, así cada uno vuelve a su sesión; `FRONTEND_URL` se usa si esa dirección no es conocida |
| `RETURN_ORIGINS` | *(Opcional)* Más direcciones a las que puede volver MercadoPago, separadas por coma (ej. la de producción). `localhost`, `127.0.0.1`, la IP de la red local y ngrok ya se aceptan |

> `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta
> Supabase automáticamente; no hay que cargarlos.

## Despliegue con CLI (alternativa al editor web, sin Docker)

```bash
supabase login
supabase link --project-ref gsdloypnhwsagdkkiwwo
supabase secrets set MERCADOPAGO_ACCESS_TOKEN=APP_USR-xxxxxxxx FRONTEND_URL=https://tu-url
supabase functions deploy create-preference
supabase functions deploy create-job-preference
supabase functions deploy refund-job-payment
supabase functions deploy create-admin
supabase functions deploy mp-webhook --no-verify-jwt
```
