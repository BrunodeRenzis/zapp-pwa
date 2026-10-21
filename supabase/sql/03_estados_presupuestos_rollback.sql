-- =============================================================================
-- ZAPP — REVERTIR 03_estados_presupuestos.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Borra el trigger y las funciones. Los trabajos que se corrigieron de "open"
-- a "quoted" quedan así: es su estado correcto (tienen presupuestos pendientes).
-- =============================================================================

drop trigger if exists trg_mark_job_quoted on job_quotes;
drop function if exists mark_job_quoted();
drop function if exists job_quote_counts(uuid[]);
