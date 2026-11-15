create or replace function mark_job_quoted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update jobs
     set status = 'quoted'
   where id = new.job_id
     and status = 'open';
  return new;
end;
$$;

drop trigger if exists trg_mark_job_quoted on job_quotes;
create trigger trg_mark_job_quoted
  after insert on job_quotes
  for each row execute function mark_job_quoted();

update jobs
   set status = 'quoted'
 where status = 'open'
   and exists (
     select 1 from job_quotes q
      where q.job_id = jobs.id and q.status = 'pending'
   );


create or replace function job_quote_counts(p_job_ids uuid[])
returns table (job_id uuid, quotes_count integer)
language sql
stable
security definer
set search_path = public
as $$
  select q.job_id, count(*)::integer
    from job_quotes q
   where q.job_id = any (p_job_ids)
     and q.status = 'pending'
   group by q.job_id;
$$;

revoke all on function job_quote_counts(uuid[]) from public, anon;
grant execute on function job_quote_counts(uuid[]) to authenticated;
