-- =============================================================================
-- ZAPP — Confirmación automática del trabajo a los 3 días
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/13_confirmacion_automatica_rollback.sql
--
-- Por qué:
--   · El pago se libera recién cuando el cliente confirma que el trabajo está
--     terminado. Si el cliente nunca confirma, el dinero del profesional queda
--     retenido sin plazo.
--
-- Qué hace:
--   1. Guarda en jobs.finished_at cuándo el profesional finalizó (cuando sube
--      las fotos del trabajo terminado). Lo pone la base, no la app: nadie lo
--      puede cambiar a mano para adelantar el plazo.
--   2. Una tarea cada hora confirma los trabajos que el profesional finalizó
--      hace 3 días o más y el cliente no confirmó. Al pasar a "completed", el
--      trigger de 01 libera el pago como siempre.
--   3. Si el cliente denunció a ese profesional después de publicar el trabajo,
--      no se confirma solo: queda para que lo resuelva el equipo. Las denuncias
--      no guardan el trabajo, por eso se busca por cliente, profesional y fecha.
--
-- Qué NO cambia:
--   · El cliente puede seguir confirmando antes, como hasta ahora.
--   · Los trabajos que ya estaban finalizados esperando confirmación: su plazo
--     de 3 días empieza a correr desde que se ejecuta este script.
--
-- Requiere: pg_cron (ya activo por 05) y 01 (job_payments y su trigger).
-- =============================================================================


-- ─── 0. Control: las columnas que se usan existen ────────────────────────────

do $$
declare
  faltan text;
begin
  select string_agg(t || '.' || c, ', ')
    into faltan
    from (values ('jobs', 'completion_photos'), ('jobs', 'client_id'), ('jobs', 'created_at'),
                 ('reports', 'reporter_id'), ('reports', 'reported_id'), ('reports', 'created_at')) as v(t, c)
   where not exists (
     select 1 from information_schema.columns
      where table_schema = 'public' and table_name = v.t and column_name = v.c
   );
  if faltan is not null then
    raise exception 'No se aplicó nada. Faltan estas columnas: %', faltan;
  end if;
end $$;


-- ─── 1. Cuándo finalizó el profesional ───────────────────────────────────────

alter table jobs add column if not exists finished_at timestamptz;

drop trigger if exists trg_set_job_finished_at on jobs;

-- Trabajos ya finalizados que esperan confirmación: el plazo corre desde hoy
update jobs
   set finished_at = now()
 where status = 'in_progress'
   and finished_at is null
   and coalesce(jsonb_array_length(to_jsonb(completion_photos)), 0) > 0;

create or replace function public.set_job_finished_at()
returns trigger
language plpgsql
as $$
begin
  if coalesce(jsonb_array_length(to_jsonb(new.completion_photos)), 0) > 0
     and coalesce(jsonb_array_length(to_jsonb(old.completion_photos)), 0) = 0 then
    new.finished_at := now();
  else
    -- Nadie lo cambia a mano
    new.finished_at := old.finished_at;
  end if;
  return new;
end;
$$;

create trigger trg_set_job_finished_at
  before update on jobs
  for each row execute function public.set_job_finished_at();


-- ─── 2. Confirmación automática ──────────────────────────────────────────────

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

-- Nadie la puede llamar desde la app: solo la tarea programada y el SQL Editor
revoke all on function public.auto_confirm_finished_jobs() from public, anon, authenticated;

-- Cada hora en punto. Con el mismo nombre, cron.schedule actualiza la tarea si ya existe.
select cron.schedule(
  'zapp-auto-confirm-jobs',
  '0 * * * *',
  $$ select public.auto_confirm_finished_jobs(); $$
);
