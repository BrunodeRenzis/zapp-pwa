-- =============================================================================
-- ZAPP — Los avisos de notification_queue se ven en la campana de la app
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/17_avisos_en_la_app_rollback.sql
--
-- Por qué:
--   · El backoffice y la base dejan avisos en notification_queue (denuncia
--     resuelta, retiro transferido o rechazado, "te extrañamos"…), pero nada los
--     mandaba ni los mostraba: el usuario nunca se enteraba.
--
-- Qué hace:
--   1. notification_queue.read_at: cuándo el usuario vio el aviso en la app.
--      Es aparte de status, que sigue siendo el del envío push.
--      notification_queue.dismissed_at: cuándo lo borró de la campana (la X).
--      La fila queda: es el historial de lo que se le avisó.
--   2. my_notifications(límite): los avisos del usuario logueado, del más nuevo
--      al más viejo. No trae los cancelados, los programados para más adelante,
--      los que borró ni los que vio hace más de 7 días.
--   3. mark_my_notifications_read(ids): los marca como vistos (solo los propios).
--      dismiss_my_notifications(ids): los saca de la campana (solo los propios).
--   4. Cada usuario puede leer sus avisos (hace falta para el tiempo real) y la
--      tabla se publica en supabase_realtime: la campana se actualiza sola.
-- =============================================================================


-- ─── 0. Control: lo que se usa existe ────────────────────────────────────────

do $$
declare
  faltan text;
begin
  select string_agg('notification_queue.' || c, ', ')
    into faltan
    from unnest(array['id', 'user_id', 'title', 'message', 'type', 'created_at']) as c
   where not exists (
     select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'notification_queue' and column_name = c
   );
  if faltan is not null then
    raise exception 'No se aplicó nada. Faltan estas columnas: %', faltan;
  end if;
end $$;


-- ─── 1. Visto en la app ──────────────────────────────────────────────────────

alter table notification_queue add column if not exists read_at timestamptz;
alter table notification_queue add column if not exists dismissed_at timestamptz;

create index if not exists notification_queue_user_created_idx
  on notification_queue (user_id, created_at desc);


-- ─── 2. Mis avisos ───────────────────────────────────────────────────────────
-- status y scheduled_at son de la cola push (los creó el equipo del backoffice):
-- se leen a través de to_jsonb para que la función no dependa de que existan.

create or replace function public.my_notifications(p_limit integer default 30)
returns table (id uuid, title text, message text, type text, created_at timestamptz, read_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select n.id, n.title::text, n.message::text, n.type::text,
         coalesce((to_jsonb(n) ->> 'scheduled_at')::timestamptz, n.created_at),
         n.read_at
    from notification_queue n
   where n.user_id = auth.uid()
     and coalesce(to_jsonb(n) ->> 'status', '') <> 'cancelled'
     and coalesce((to_jsonb(n) ->> 'scheduled_at')::timestamptz, n.created_at) <= now()
     and n.dismissed_at is null
     -- Los ya vistos se van solos a la semana
     and (n.read_at is null or n.read_at > now() - interval '7 days')
   order by 5 desc
   limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

revoke all on function public.my_notifications(integer) from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;


-- ─── 3. Marcar como vistos y borrar ──────────────────────────────────────────

create or replace function public.mark_my_notifications_read(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;

  update notification_queue
     set read_at = now()
   where user_id = auth.uid()
     and read_at is null
     and id = any (coalesce(p_ids, '{}'));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.mark_my_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_my_notifications_read(uuid[]) to authenticated;

-- La X de cada aviso: deja de aparecer en la campana (y queda como visto)
create or replace function public.dismiss_my_notifications(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;

  update notification_queue
     set dismissed_at = now(),
         read_at = coalesce(read_at, now())
   where user_id = auth.uid()
     and dismissed_at is null
     and id = any (coalesce(p_ids, '{}'));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.dismiss_my_notifications(uuid[]) from public, anon;
grant execute on function public.dismiss_my_notifications(uuid[]) to authenticated;


-- ─── 4. Tiempo real ──────────────────────────────────────────────────────────
-- Realtime solo manda los cambios que el usuario puede leer (RLS). Esta policy
-- puede convivir con la que ya haya puesto el equipo: se suman.

drop policy if exists "notification_queue: leer propios avisos" on notification_queue;
create policy "notification_queue: leer propios avisos"
  on notification_queue for select
  to authenticated
  using (user_id = auth.uid());

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notification_queue'
     ) then
    alter publication supabase_realtime add table public.notification_queue;
  end if;
end $$;


-- Para revisar: tiene que aparecer notification_queue
select tablename from pg_publication_tables
 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notification_queue';
