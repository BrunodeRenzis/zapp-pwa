-- =============================================================================
-- ZAPP — REVERTIR 05_suscripciones.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Borra la tarea programada, las funciones, el historial de pagos de Premium y
-- la comisión Premium. Las suscripciones que ya se marcaron como vencidas
-- quedan así: es su estado correcto.
-- Antes de correrlo, volver a desplegar la versión anterior de mp-webhook.
-- =============================================================================

-- La tarea puede no existir si el script 05 falló a mitad: se ignora el error
do $$
begin
  perform cron.unschedule('zapp-expire-subscriptions');
exception when others then
  null;
end;
$$;

drop function if exists expire_subscriptions();
drop function if exists cancel_my_subscription();
drop function if exists apply_subscription_payment(text, uuid, uuid, numeric);

drop table if exists subscription_payments;

alter table platform_settings drop column if exists premium_fee_percent;
