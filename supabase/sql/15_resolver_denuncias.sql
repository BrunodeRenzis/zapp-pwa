-- =============================================================================
-- ZAPP — El backoffice resuelve las denuncias de un trabajo (libera o devuelve el pago)
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/15_resolver_denuncias_rollback.sql
--
-- Por qué:
--   · Con una denuncia del cliente, la confirmación automática (13/14) no libera
--     el pago: queda en garantía hasta que el equipo decida. Hoy esa decisión solo
--     se podía tomar a mano en la base.
--   · Un admin no podía ver trabajos ni pagos ajenos (RLS), ni cambiar el estado
--     de un trabajo.
--
-- Qué hace:
--   1. Los admins (is_admin del backoffice) pueden ver todos los trabajos y pagos.
--      Solo lectura: los cambios pasan por la función del punto 3.
--   2. Estado 'resolved' para las denuncias: resuelta sin bloquear a nadie (el
--      bloqueo sigue siendo 'resolved_blocked').
--   3. admin_resolve_job_report(trabajo, decisión, notas), solo para admins:
--      · 'release': el trabajo pasa a completado y el trigger de 01 libera el pago
--        al profesional.
--      · 'refund': el trabajo pasa a cancelado. El reembolso por MercadoPago lo hace
--        después la Edge Function refund-job-payment (que ahora acepta admins).
--      En los dos casos marca como resueltas las denuncias pendientes del trabajo
--      (la del cliente y la versión del profesional) y les avisa a los dos.
--
-- Requiere: 14 (reports.job_id) y la función is_admin(uuid) del backoffice.
-- =============================================================================


-- ─── 0. Control: lo que se usa existe ────────────────────────────────────────

do $$
declare
  faltan text;
begin
  select string_agg(t || '.' || c, ', ')
    into faltan
    from (values ('reports', 'job_id'), ('reports', 'status'), ('reports', 'reviewed_by'),
                 ('reports', 'reviewed_at'), ('reports', 'admin_notes'), ('reports', 'updated_at'),
                 ('jobs', 'cancellation_reason'), ('notification_queue', 'type')) as v(t, c)
   where not exists (
     select 1 from information_schema.columns
      where table_schema = 'public' and table_name = v.t and column_name = v.c
   );
  if faltan is not null then
    raise exception 'No se aplicó nada. Faltan estas columnas (¿se corrió el 14?): %', faltan;
  end if;
  if to_regprocedure('public.is_admin(uuid)') is null then
    raise exception 'No se aplicó nada. Falta la función is_admin(uuid) del backoffice.';
  end if;
end $$;


-- ─── 1. Los admins ven todos los trabajos y pagos ────────────────────────────

drop policy if exists "jobs: admin lee todo" on jobs;
create policy "jobs: admin lee todo"
  on jobs for select
  to authenticated
  using (public.is_admin(auth.uid()));

drop policy if exists "job_payments: admin lee todo" on job_payments;
create policy "job_payments: admin lee todo"
  on job_payments for select
  to authenticated
  using (public.is_admin(auth.uid()));


-- ─── 2. Estado 'resolved' para las denuncias ─────────────────────────────────
-- reports.status puede ser un enum o texto con un check: se amplía el que sea.

do $$
declare
  v_tipo   text;
  v_nombre text;
  r        record;
begin
  select data_type, udt_name into v_tipo, v_nombre
    from information_schema.columns
   where table_schema = 'public' and table_name = 'reports' and column_name = 'status';

  if v_tipo = 'USER-DEFINED' then
    execute format('alter type public.%I add value if not exists %L', v_nombre, 'resolved');
  else
    for r in
      select conname from pg_constraint
       where conrelid = 'public.reports'::regclass and contype = 'c'
         and pg_get_constraintdef(oid) ilike '%status%'
    loop
      execute format('alter table public.reports drop constraint %I', r.conname);
    end loop;
    alter table public.reports add constraint reports_status_check
      check (status in ('pending', 'under_review', 'resolved', 'resolved_blocked', 'resolved_dismissed'));
  end if;
end $$;


-- ─── 3. Resolver la denuncia de un trabajo ───────────────────────────────────

create or replace function public.admin_resolve_job_report(p_job_id uuid, p_decision text, p_notes text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job jobs;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Solo un administrador puede resolver denuncias';
  end if;
  if p_decision is null or p_decision not in ('release', 'refund') then
    raise exception 'Decisión inválida: %', p_decision;
  end if;

  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'Trabajo no encontrado';
  end if;
  if v_job.status <> 'in_progress' then
    raise exception 'El trabajo no está en curso (estado: %): no hay un pago para resolver', v_job.status;
  end if;
  if not exists (select 1 from job_payments where job_id = p_job_id and status = 'approved') then
    raise exception 'El trabajo no tiene un pago en garantía';
  end if;

  if p_decision = 'release' then
    -- El trigger release_job_payment (01) pasa el pago a 'released'
    update jobs set status = 'completed' where id = p_job_id;
  else
    -- cancelled_by queda vacío: canceló el equipo, no una de las partes
    update jobs
       set status = 'cancelled',
           cancellation_reason = 'Cancelado por el equipo de Zapp al resolver una denuncia'
     where id = p_job_id;
  end if;

  update reports
     set status = 'resolved',
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         admin_notes = coalesce(nullif(trim(p_notes), ''), admin_notes),
         updated_at = now()
   where job_id = p_job_id
     and status in ('pending', 'under_review');

  insert into notification_queue (user_id, title, message, type)
  values
    (v_job.client_id, 'Resolvimos la denuncia',
     case p_decision
       when 'release' then format('Revisamos la denuncia sobre «%s». El pago se le liberó al profesional.', v_job.title)
       else format('Revisamos la denuncia sobre «%s». Cancelamos el trabajo y te devolvemos el pago.', v_job.title)
     end,
     'report_resolved'),
    (v_job.selected_professional_id, 'Resolvimos la denuncia',
     case p_decision
       when 'release' then format('Revisamos la denuncia sobre «%s». Te liberamos el pago: ya está en Mis ganancias.', v_job.title)
       else format('Revisamos la denuncia sobre «%s». El trabajo se canceló y el pago se le devolvió al cliente.', v_job.title)
     end,
     'report_resolved');

  return case p_decision when 'release' then 'released' else 'cancelled' end;
end;
$$;

revoke all on function public.admin_resolve_job_report(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_job_report(uuid, text, text) to authenticated;
