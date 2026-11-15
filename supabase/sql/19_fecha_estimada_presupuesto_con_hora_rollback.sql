alter table public.job_quotes
  alter column estimated_start_date
  type date
  using (estimated_start_date at time zone 'America/Argentina/Buenos_Aires')::date;
