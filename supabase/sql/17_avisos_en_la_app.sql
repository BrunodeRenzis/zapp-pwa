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


alter table notification_queue add column if not exists read_at timestamptz;
alter table notification_queue add column if not exists dismissed_at timestamptz;

create index if not exists notification_queue_user_created_idx
  on notification_queue (user_id, created_at desc);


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
     and (n.read_at is null or n.read_at > now() - interval '7 days')
   order by 5 desc
   limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

revoke all on function public.my_notifications(integer) from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;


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


select tablename from pg_publication_tables
 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notification_queue';
