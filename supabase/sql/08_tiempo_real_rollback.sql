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
