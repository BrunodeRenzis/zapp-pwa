-- =============================================================================
-- ZAPP — REVERTIR 13_confirmacion_automatica.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Saca la tarea y el registro de cuándo finalizó el profesional. Los trabajos
-- que ya se confirmaron solos quedan completados y sus pagos, liberados.
-- =============================================================================


select cron.unschedule(jobid) from cron.job where jobname = 'zapp-auto-confirm-jobs';
drop function if exists public.auto_confirm_finished_jobs();

drop trigger if exists trg_set_job_finished_at on jobs;
drop function if exists public.set_job_finished_at();

alter table jobs drop column if exists finished_at;
