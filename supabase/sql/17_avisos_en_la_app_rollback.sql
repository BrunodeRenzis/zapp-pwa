-- =============================================================================
-- ZAPP — REVERTIR 17_avisos_en_la_app.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Saca las funciones de avisos, la policy de lectura propia y la tabla de la
-- publicación de tiempo real, y borra read_at y dismissed_at. La campana de la
-- app sigue andando con los mensajes del chat: los avisos dejan de aparecer.
-- =============================================================================


drop function if exists public.my_notifications(integer);
drop function if exists public.mark_my_notifications_read(uuid[]);
drop function if exists public.dismiss_my_notifications(uuid[]);

drop policy if exists "notification_queue: leer propios avisos" on notification_queue;

do $$
begin
  if exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notification_queue'
  ) then
    alter publication supabase_realtime drop table public.notification_queue;
  end if;
end $$;

drop index if exists notification_queue_user_created_idx;
alter table notification_queue drop column if exists read_at;
alter table notification_queue drop column if exists dismissed_at;
