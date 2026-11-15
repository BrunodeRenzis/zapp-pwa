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


alter table jobs add column if not exists finished_at timestamptz;

drop trigger if exists trg_set_job_finished_at on jobs;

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
    new.finished_at := old.finished_at;
  end if;
  return new;
end;
$$;

create trigger trg_set_job_finished_at
  before update on jobs
  for each row execute function public.set_job_finished_at();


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

revoke all on function public.auto_confirm_finished_jobs() from public, anon, authenticated;

select cron.schedule(
  'zapp-auto-confirm-jobs',
  '0 * * * *',
  $$ select public.auto_confirm_finished_jobs(); $$
);
