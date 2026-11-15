# Scripts SQL (Supabase)

Cambios de base de datos de la integración con MercadoPago, referidos, favoritos, tiempo real y acreditaciones.
Se ejecutan **a mano** en Dashboard → SQL Editor → New query → Run, **en orden**.

- Todos se pueden volver a ejecutar sin errores (`if not exists` / `drop ... if exists`).
- Todos son **aditivos**: no borran ni modifican columnas existentes. El único que
  corrige datos es el 03 (trabajos con presupuestos que habían quedado en `open`).
  La excepción es el 11, que borra las tablas de objetivos semanales.
- Cada uno tiene su script `*_rollback.sql` para revertirlo, salvo el 11.

> ⚠️ La base es **compartida y en producción**. Los scripts marcados como aplicados
> ya están corriendo: no hace falta ejecutarlos de nuevo al mergear.

## Orden y estado

| # | Script | Qué agrega | Estado |
|---|---|---|---|
| 01 | `01_job_payments.sql` | Pagos de trabajos con garantía (`job_payments`), solicitudes de retiro (`withdrawal_requests`), trigger que libera el pago al completar el trabajo y función `request_withdrawal` | ✅ Aplicado |
| 02 | `02_bloquear_inicio_sin_pago.sql` | Impide que un usuario pase un trabajo a `in_progress` sin pago confirmado (solo el webhook puede) | ✅ Aplicado |
| 03 | `03_estados_presupuestos.sql` | Trigger que pasa el trabajo a `quoted` al recibir un presupuesto (+ corrige los que quedaron en `open`) y `job_quote_counts` (conteo real de presupuestos para profesionales) | ✅ Aplicado |
| 04 | `04_referidos.sql` | Sistema de referidos: `referral_codes`, `referrals`, `user_benefits`, funciones para obtener/validar/aplicar códigos y trigger que usa, devuelve y premia beneficios según el estado del pago | ✅ Aplicado |
| 05 | `05_suscripciones.sql` | Premium como pase de 30 días: historial `subscription_payments`, renovación idempotente, cancelación, vencimiento automático con `pg_cron`, y comisión menor para Premium (`platform_settings.premium_fee_percent`) | ✅ Aplicado |
| 06 | `06_favoritos.sql` | Profesionales favoritos (`favorite_professionals`) | ✅ Aplicado |
| 07 | `07_proteccion_premium.sql` | Impide que un usuario se asigne `is_premium` o se quite un bloqueo desde la app, o modifique su propia suscripción; vencimiento de Premium cada 10 min | ✅ Aplicado |
| 08 | `08_tiempo_real.sql` | Activa Realtime en `jobs`, `job_quotes`, `job_payments`, `withdrawal_requests`, `profiles` y `user_subscriptions` para que la app muestre los cambios de estado sin recargar (respeta RLS) | ✅ Aplicado |
| 09 | `09_acreditaciones.sql` | Acreditaciones: el profesional ya no puede editarlas ni cargarlas aprobadas (solo el backoffice aprueba), no puede marcarse `is_verified`, y vencimiento diario: marca `is_expired` y saca de verificados a quien no tiene ninguna acreditación aprobada vigente | ✅ Aplicado |
| 10 | `10_certificaciones_reemplazo.sql` | (De Ricardo) El profesional puede borrar sus acreditaciones **rechazadas**: lo usa "Volver a subir acreditación", que crea la corregida y borra la rechazada | ✅ Aplicado |
| 11 | `11_quitar_objetivos.sql` | Borra `objective_progress` y `professional_objectives` (Zapp no tiene objetivos semanales). Antes controla que ninguna función, tarea programada, vista o tabla las use, y si encuentra algo frena sin borrar nada | ✅ Aplicado |
| 12 | `12_rubros_nuevos.sql` | Pasa de 6 a 12 rubros: Cerrajero, Fumigador, Herrero, Jardinero, Techista y Técnico de aire acondicionado (si alguno ya existía, lo reactiva). El rollback los desactiva | ✅ Aplicado |
| 13 | `13_confirmacion_automatica.sql` | Si el cliente no confirma, el trabajo se confirma solo (y se libera el pago) a los 3 días de que el profesional lo finalizó, salvo que el cliente haya denunciado al profesional. Guarda `jobs.finished_at` (lo pone la base) y corre una tarea cada hora | ✅ Aplicado |
| 14 | `14_denuncias_del_trabajo.sql` | Las denuncias guardan el trabajo (`reports.job_id`); el cliente ya no puede cancelar (ni recibir el reembolso) un trabajo que el profesional finalizó; `job_reports_for_me` para que cada parte vea las denuncias de su trabajo; la confirmación automática se frena solo por denuncias de ese trabajo | ✅ Aplicado |
| 15 | `15_resolver_denuncias.sql` | El backoffice resuelve las denuncias de un trabajo: los admins ven todos los trabajos y pagos, estado `resolved` para las denuncias y `admin_resolve_job_report` (libera el pago al profesional o cancela el trabajo para devolvérselo al cliente; marca resueltas las denuncias del trabajo y avisa a los dos). Se usa junto con la nueva versión de `refund-job-payment` | ✅ Aplicado |
| 16 | `16_retiros_backoffice.sql` | El backoffice resuelve los pedidos de retiro: los admins los ven, `withdrawal_requests` guarda quién lo resolvió, cuándo y una nota (n.º de operación o motivo), y `admin_resolve_withdrawal` los marca como transferidos o rechazados (el rechazado vuelve al saldo) y le avisa al profesional | ✅ Aplicado |
| 17 | `17_avisos_en_la_app.sql` | Los avisos de `notification_queue` se ven en la campana de la app: `read_at` (visto en la app, aparte del estado del envío push), `dismissed_at` (lo borró con la X), `my_notifications` (los avisos propios, sin cancelados, programados para después, borrados ni vistos hace más de 7 días), `mark_my_notifications_read` y `dismiss_my_notifications`; cada usuario lee los suyos y la tabla se publica en tiempo real | ✅ Aplicado |
| 18 | `18_pagos_y_premium_backoffice.sql` | El backoffice ve las suscripciones Premium, sus pagos y los planes (los pagos de trabajos ya los veía con el 15), y cambia la comisión con `admin_set_platform_fees` (entre 0 y 50 %; la de Premium no puede ser mayor que la general). `platform_settings` guarda quién la cambió y cuándo | ✅ Aplicado |
| 19 | `19_fecha_estimada_presupuesto_con_hora.sql` | `job_quotes.estimated_start_date` pasa de `date` a `timestamp with time zone` para guardar también la hora elegida al enviar un presupuesto (la app la manda en UTC y la muestra en la hora del teléfono). Las fechas que ya estaban quedan a las 00:00 de Argentina | ✅ Aplicado |
| 20 | `20_presupuestar_solo_verificados.sql` | Solo presupuesta el profesional verificado por el backoffice (`profiles.is_verified = true`): un trigger en `job_quotes` rechaza los presupuestos nuevos de quien está sin revisar, rechazado o con las acreditaciones vencidas. Los presupuestos y trabajos que ya existen no cambian | ✅ Aplicado |
| 21 | `21_dni_unico.sql` | Un DNI por cuenta: `dni_exists` (el registro avisa en el primer paso, como con el email) y un trigger en `profiles` que rechaza un perfil nuevo o un cambio de DNI si ese DNI ya está en otra cuenta. Las cuentas que ya comparten DNI siguen funcionando | ✅ Aplicado |
| 22 | `22_admins_solo_super_admin.sql` | Solo un super admin da o saca el acceso al backoffice: se sacan las policies que dejaban a cualquier admin agregar, cambiar o borrar filas de `user_roles` (podía darse `super_admin`). Dar el rol lo hace la función `create-admin`; sacarlo, solo un super admin y solo el rol `admin`. Suma `is_super_admin(uuid)` y `invitation_pending` a `get_admin_directory()` | ✅ Aplicado |

### Dependencias
- **04** requiere **01** (agrega columnas a `job_payments`).
- **05** requiere la extensión `pg_cron` (si falla, activarla en Database → Extensions).
- **07** requiere **05** (reprograma la tarea de vencimiento).
- **09** requiere **07** (amplía `protect_profile_fields`) y `pg_cron`. Al correrlo, aplica el vencimiento en el momento: puede marcar acreditaciones vencidas y sacar de verificados a profesionales cuyas acreditaciones aprobadas vencieron todas.
- **13** requiere **01** (libera el pago con su trigger) y `pg_cron`.
- **14** requiere **13** (`jobs.finished_at` y la confirmación automática).
- **16** requiere **01** (`withdrawal_requests`) y la función `is_admin(uuid)` del backoffice.
- **17** usa `notification_queue`, la tabla del backoffice. Sin él, la campana muestra solo los mensajes del chat.
- **18** requiere **05** (`subscription_payments` y `premium_fee_percent`) y la función `is_admin(uuid)` del backoffice.
- **19** requiere la tabla `job_quotes` y su columna `estimated_start_date`.
- **20** usa `profiles.is_verified` (lo protege **09**). La app ya oculta "Enviar presupuesto" sin él; el 20 lo controla también en la base.
- **21** no depende de otros. Sin él, el registro no puede avisar el DNI repetido en el primer paso (sigue de largo) y la base no lo frena.
- **22** requiere la función `is_admin(uuid)` del backoffice. Correrlo **después** de desplegar `create-admin` y de que el backoffice use esa función: sin ella no queda forma de dar el rol desde el backoffice.
- **15** requiere **14** (`reports.job_id`) y la función `is_admin(uuid)` del backoffice. Después de correrlo, volver a desplegar `refund-job-payment` (ahora acepta admins).
- **11** no se puede revertir. Su control mira solo la base: el código del backoffice no está en este repo, aunque el README no nombra esas tablas entre las que usa.

## Para revertir

Correr los `*_rollback.sql` en **orden inverso**: 22 → 21 → 20 → 19 → 18 → 17 → 16 → 15 → 14 → 13 → 12 → 10 → 09 → 08 → 07 → 06 → 05 → 04 → 03 → (02) → 01. El 11 no tiene. El rollback de 19 elimina las horas guardadas.
Antes de revertir 01, 04 o 05, volver a desplegar la versión anterior de las Edge
Functions que los usan (ver `supabase/functions/README.md`).

## Tareas programadas

| Tarea (`pg_cron`) | Frecuencia | Qué hace |
|---|---|---|
| `zapp-expire-subscriptions` | cada 10 min | Vence suscripciones y apaga `profiles.is_premium` |
| `zapp-expire-certifications` | todos los días 00:05 (ART) | Marca acreditaciones vencidas y pasa a `is_verified = null` a quien se quedó sin ninguna aprobada vigente |
| `zapp-auto-confirm-jobs` | cada hora | Confirma los trabajos finalizados hace 3 días o más que el cliente no confirmó ni denunció (el pago se libera solo) |
