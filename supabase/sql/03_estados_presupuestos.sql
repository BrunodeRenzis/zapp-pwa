-- =============================================================================
-- ZAPP — Estado "quoted" y conteo de presupuestos (server-side)
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/03_estados_presupuestos_rollback.sql
-- =============================================================================


-- ─── 1. PASAR EL TRABAJO A "quoted" AL RECIBIR UN PRESUPUESTO ────────────────
-- Antes lo intentaba el profesional desde el frontend, pero la RLS de jobs no
-- lo deja actualizar un trabajo público que no tiene asignado, y el update
-- fallaba en silencio: el trabajo quedaba en "open" aunque tuviera presupuestos.

create or replace function mark_job_quoted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update jobs
     set status = 'quoted'
   where id = new.job_id
     and status = 'open';
  return new;
end;
$$;

drop trigger if exists trg_mark_job_quoted on job_quotes;
create trigger trg_mark_job_quoted
  after insert on job_quotes
  for each row execute function mark_job_quoted();

-- Corrige los trabajos que ya tienen presupuestos pendientes y quedaron en "open"
update jobs
   set status = 'quoted'
 where status = 'open'
   and exists (
     select 1 from job_quotes q
      where q.job_id = jobs.id and q.status = 'pending'
   );


-- ─── 2. CONTEO REAL DE PRESUPUESTOS PARA LOS PROFESIONALES ───────────────────
-- Por RLS, un profesional solo puede leer SUS presupuestos, así que no puede
-- contar los de la competencia. Esta función devuelve solo la cantidad de
-- presupuestos pendientes por trabajo (sin montos ni quién los envió).

create or replace function job_quote_counts(p_job_ids uuid[])
returns table (job_id uuid, quotes_count integer)
language sql
stable
security definer
set search_path = public
as $$
  select q.job_id, count(*)::integer
    from job_quotes q
   where q.job_id = any (p_job_ids)
     and q.status = 'pending'
   group by q.job_id;
$$;

revoke all on function job_quote_counts(uuid[]) from public, anon;
grant execute on function job_quote_counts(uuid[]) to authenticated;
