-- =============================================================================
-- ZAPP — REVERTIR 07_proteccion_premium.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
-- =============================================================================

drop trigger if exists trg_protect_profile_fields on profiles;
drop function if exists protect_profile_fields();

drop trigger if exists trg_protect_user_subscriptions on user_subscriptions;
drop function if exists protect_user_subscriptions();

-- El vencimiento vuelve a correr cada hora (como lo dejó 05_suscripciones.sql)
select cron.schedule(
  'zapp-expire-subscriptions',
  '0 * * * *',
  $$ select public.expire_subscriptions(); $$
);
