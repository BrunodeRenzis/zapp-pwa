-- Rollback de 08 · Actualización en tiempo real
--
-- Saca de la publicación `supabase_realtime` las tablas que agregó el 08.
-- `messages` (chat) no se toca. La app sigue funcionando: solo deja de
-- actualizarse sola ante cambios (mantiene la recarga al volver a la app).

do $$
declare
  t text;
begin
  foreach t in array array[
    'jobs',
    'job_quotes',
    'job_payments',
    'withdrawal_requests',
    'profiles',
    'user_subscriptions',
    'certifications'
  ]
  loop
    if exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end if;
  end loop;
end $$;
