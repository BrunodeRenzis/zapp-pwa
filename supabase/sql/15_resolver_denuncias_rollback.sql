-- =============================================================================
-- ZAPP — REVERTIR 15_resolver_denuncias.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Saca la función para resolver denuncias y la lectura de trabajos y pagos para
-- admins. El estado 'resolved' queda: Postgres no permite sacar un valor de un
-- enum, y las denuncias ya resueltas lo siguen usando.
-- =============================================================================


drop function if exists public.admin_resolve_job_report(uuid, text, text);

drop policy if exists "jobs: admin lee todo" on jobs;
drop policy if exists "job_payments: admin lee todo" on job_payments;
