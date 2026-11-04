-- =============================================================================
-- ZAPP — REVERTIR 18_pagos_y_premium_backoffice.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Saca la función para cambiar la comisión y la lectura para admins de
-- suscripciones, pagos de Premium, planes y configuración. La comisión queda
-- con el último valor que se guardó.
-- Las columnas updated_at y updated_by de platform_settings quedan: puede que
-- el equipo ya las tuviera. Para borrarlas, descomentar las líneas de abajo.
-- =============================================================================


drop function if exists public.admin_set_platform_fees(numeric, numeric);

drop policy if exists "user_subscriptions: admin lee todo" on user_subscriptions;
drop policy if exists "subscription_payments: admin lee todo" on subscription_payments;
drop policy if exists "plans: admin lee todo" on plans;
drop policy if exists "platform_settings: admin lee" on platform_settings;

-- alter table platform_settings drop column if exists updated_by;
-- alter table platform_settings drop column if exists updated_at;
