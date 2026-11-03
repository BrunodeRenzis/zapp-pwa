-- =============================================================================
-- ZAPP — REVERTIR 16_retiros_backoffice.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Saca la función para resolver retiros y la lectura de pedidos para admins.
-- Las columnas resolved_by, resolved_at y admin_note quedan: tienen la historia
-- de los retiros ya resueltos. Para borrarlas, descomentar las líneas de abajo.
-- =============================================================================


drop function if exists public.admin_resolve_withdrawal(uuid, text, text);

drop policy if exists "withdrawals: admin lee todo" on withdrawal_requests;

-- alter table withdrawal_requests drop column if exists resolved_by;
-- alter table withdrawal_requests drop column if exists resolved_at;
-- alter table withdrawal_requests drop column if exists admin_note;
