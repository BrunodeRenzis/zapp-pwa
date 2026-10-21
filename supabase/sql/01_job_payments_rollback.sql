-- =============================================================================
-- ZAPP — REVERTIR 01_job_payments.sql (y 02, si se hubiera corrido)
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Deja la base como estaba antes de la migración. Solo borra lo que crearon
-- estos scripts; no toca columnas ni datos de las tablas existentes.
-- ⚠️ Se pierden los registros de pagos de trabajos y retiros (job_payments,
-- withdrawal_requests). jobs, profiles, job_quotes, etc. quedan igual.
--
-- Antes de correrlo:
--   1. Volver a desplegar la versión anterior de mp-webhook (está en git).
--   2. Borrar las functions create-job-preference y refund-job-payment.
-- =============================================================================

-- 02_bloquear_inicio_sin_pago.sql (no hace nada si nunca se corrió)
drop trigger if exists trg_enforce_paid_job_start on jobs;
drop function if exists enforce_paid_job_start();

-- Trigger de liberación: es lo único que se engancha a una tabla existente (jobs)
drop trigger if exists trg_release_job_payment on jobs;
drop function if exists release_job_payment();

-- Función de retiro (va antes que la tabla porque devuelve su tipo de fila)
drop function if exists request_withdrawal(text);

-- Tablas nuevas (sus policies e índices se borran con ellas)
drop table if exists withdrawal_requests;
drop table if exists job_payments;
