drop function if exists public.admin_resolve_job_report(uuid, text, text);

drop policy if exists "jobs: admin lee todo" on jobs;
drop policy if exists "job_payments: admin lee todo" on job_payments;
