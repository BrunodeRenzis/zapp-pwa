-- =============================================================================
-- ZAPP — Denuncias atadas al trabajo y sin reembolso después de finalizar
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/14_denuncias_del_trabajo_rollback.sql
--
-- Por qué:
--   · Aunque el profesional ya hubiera finalizado, el cliente podía denunciarlo,
--     cancelar el trabajo y recibir el reembolso al instante, sin que nadie lo
--     revisara.
--   · Las denuncias no guardaban el trabajo: el equipo no podía ver las fotos de
--     finalización al lado, y el profesional ni se enteraba de que lo denunciaron.
--
-- Qué hace:
--   1. reports.job_id: la app lo completa al denunciar desde un trabajo.
--   2. El cliente no puede cancelar un trabajo que el profesional ya finalizó.
--      Si hay un problema, lo denuncia y la plata queda en garantía hasta que lo
--      resuelva el equipo. (El backoffice no se ve afectado: el bloqueo es solo
--      para el cliente del trabajo.)
--   3. job_reports_for_me(job): cada participante ve las denuncias de ese
--      trabajo que hizo o que le hicieron (motivo, descripción y fecha), para que
--      el profesional sepa qué le reclaman y pueda contar su versión.
--   4. La confirmación automática (13) usa job_id para frenarse con una denuncia
--      del cliente sobre ese trabajo. Las viejas, sin job_id, siguen frenándola
--      como antes.
--
-- Requiere: 13 (jobs.finished_at y la confirmación automática).
-- =============================================================================


-- ─── 0. Control: lo que se usa existe ────────────────────────────────────────

do $$
declare
  faltan text;
begin
  select string_agg(t || '.' || c, ', ')
    into faltan
    from (values ('jobs', 'finished_at'), ('jobs', 'completion_photos'), ('jobs', 'client_id'),
                 ('reports', 'reporter_id'), ('reports', 'reported_id'), ('reports', 'reason'),
                 ('reports', 'description'), ('reports', 'created_at')) as v(t, c)
   where not exists (
     select 1 from information_schema.columns
      where table_schema = 'public' and table_name = v.t and column_name = v.c
   );
  if faltan is not null then
    raise exception 'No se aplicó nada. Faltan estas columnas (¿se corrió el 13?): %', faltan;
  end if;
end $$;


-- ─── 1. La denuncia guarda el trabajo ────────────────────────────────────────

alter table reports add column if not exists job_id uuid references jobs(id) on delete set null;
create index if not exists reports_job_idx on reports (job_id);


-- ─── 2. Sin cancelación del cliente después de que el profesional finalizó ───

create or replace function public.block_cancel_after_finish()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'cancelled'
     and old.status is distinct from 'cancelled'
     and auth.uid() = old.client_id
     and (old.finished_at is not null
          or coalesce(jsonb_array_length(to_jsonb(old.completion_photos)), 0) > 0) then
    raise exception 'El profesional ya finalizó el trabajo. Si hay un problema, denuncialo y lo revisa el equipo.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_block_cancel_after_finish on jobs;
create trigger trg_block_cancel_after_finish
  before update of status on jobs
  for each row execute function public.block_cancel_after_finish();


-- ─── 3. Denuncias de un trabajo, para quienes participan ─────────────────────

create or replace function public.job_reports_for_me(p_job_id uuid)
returns table (mine boolean, reason text, description text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select r.reporter_id = auth.uid(), r.reason::text, r.description::text, r.created_at
    from reports r
   where r.job_id = p_job_id
     and auth.uid() in (r.reporter_id, r.reported_id)
   order by r.created_at;
$$;

revoke all on function public.job_reports_for_me(uuid) from public, anon;
grant execute on function public.job_reports_for_me(uuid) to authenticated;


-- ─── 4. La confirmación automática mira las denuncias de ese trabajo ─────────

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
          and (r.job_id = j.id
               or (r.job_id is null and r.reported_id = p.professional_id and r.created_at >= j.created_at))
     );
  get diagnostics confirmados = row_count;
  return confirmados;
end;
$$;

revoke all on function public.auto_confirm_finished_jobs() from public, anon, authenticated;
