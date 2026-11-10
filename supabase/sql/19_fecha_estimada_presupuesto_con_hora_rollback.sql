-- =============================================================================
-- ZAPP — REVERTIR 19_fecha_estimada_presupuesto_con_hora.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- ADVERTENCIA: convierte la columna nuevamente a date y elimina la hora
-- almacenada. Las horas perdidas no se pueden recuperar. Cada presupuesto
-- conserva el día en hora de Argentina (las 22:30 del 10 siguen siendo el 10).
-- =============================================================================

alter table public.job_quotes
  alter column estimated_start_date
  type date
  using (estimated_start_date at time zone 'America/Argentina/Buenos_Aires')::date;
