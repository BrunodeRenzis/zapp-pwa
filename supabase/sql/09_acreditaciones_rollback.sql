drop policy if exists "El profesional puede crear sus certificaciones" on certifications;
create policy "El profesional puede crear sus certificaciones"
  on certifications for insert
  to public
  with check (auth.uid() = professional_id);

drop policy if exists "Los profesionales pueden subir certificaciones" on certifications;
create policy "Los profesionales pueden subir certificaciones"
  on certifications for insert
  to public
  with check (auth.uid() = professional_id);

drop policy if exists "Los profesionales pueden actualizar sus certificaciones" on certifications;
create policy "Los profesionales pueden actualizar sus certificaciones"
  on certifications for update
  to public
  using (auth.uid() = professional_id)
  with check (auth.uid() = professional_id);


create or replace function protect_profile_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated'
     and pg_trigger_depth() = 1
     and new.id = auth.uid() then
    if tg_op = 'INSERT' then
      new.is_premium   := false;
      new.is_blocked   := false;
      new.block_reason := null;
      new.blocked_at   := null;
      new.blocked_by   := null;
    else
      new.is_premium   := old.is_premium;
      new.is_blocked   := old.is_blocked;
      new.block_reason := old.block_reason;
      new.blocked_at   := old.blocked_at;
      new.blocked_by   := old.blocked_by;
    end if;
  end if;
  return new;
end;
$$;


select cron.unschedule(jobid) from cron.job where jobname = 'zapp-expire-certifications';
drop function if exists public.expire_certifications();
