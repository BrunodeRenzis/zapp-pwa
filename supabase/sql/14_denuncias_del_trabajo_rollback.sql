-- =============================================================================
-- ZAPP — REVERTIR 14_denuncias_del_trabajo.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Vuelve a permitir que el cliente cancele después de que el profesional
-- finalizó, saca job_reports_for_me y deja la confirmación automática como en
-- 13. Se pierde a qué trabajo corresponde cada denuncia (las denuncias quedan).
-- =============================================================================


drop trigger if exists trg_block_cancel_after_finish on jobs;
drop function if exists public.block_cancel_after_finish();

drop function if exists public.job_reports_for_me(uuid);

create or replace function public.auto_confirm_finished_jobs()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  confirmados integer;
begin
  update jobs j
     set status = 'completed'
    from job_payments p
   where p.job_id = j.id
     and p.status = 'approved'
     and j.status = 'in_progress'
     and j.finished_at is not null
     and j.finished_at <= now() - interval '3 days'
     and not exists (
       select 1 from reports r
        where r.reporter_id = j.client_id
          and r.reported_id = p.professional_id
          and r.created_at >= j.created_at
     );
  get diagnostics confirmados = row_count;
  return confirmados;
end;
$$;

revoke all on function public.auto_confirm_finished_jobs() from public, anon, authenticated;

drop index if exists reports_job_idx;
alter table reports drop column if exists job_id;
