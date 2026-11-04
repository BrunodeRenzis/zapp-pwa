-- 08 · Actualización en tiempo real
--
-- Agrega a la publicación `supabase_realtime` las tablas cuyos cambios tiene
-- que ver la app sin recargar (estado de trabajos, presupuestos, pagos,
-- retiros, Premium, calificación y acreditaciones). La app escucha esos cambios y vuelve a
-- cargar la pantalla (composable `useLiveRefresh`).
--
-- Realtime respeta RLS: cada usuario solo recibe los cambios de las filas que
-- ya puede leer, así que no se expone nada nuevo.
--
-- Se puede volver a ejecutar sin errores (solo agrega las tablas que faltan).
-- Rollback: 08_tiempo_real_rollback.sql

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
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Verificación: debería listar las 7 tablas (y `messages`, que ya estaba por el chat)
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public'
order by tablename;
