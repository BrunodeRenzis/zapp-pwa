drop policy if exists "Los profesionales pueden actualizar sus certificaciones" on certifications;

drop policy if exists "Los profesionales pueden subir certificaciones" on certifications;
drop policy if exists "El profesional puede crear sus certificaciones" on certifications;
create policy "El profesional puede crear sus certificaciones"
  on certifications for insert
  to authenticated
  with check (
    auth.uid() = professional_id
    and coalesce(is_checked, false) = false
    and coalesce(is_expired, false) = false
  );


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
      new.is_verified  := null;
    else
      new.is_premium   := old.is_premium;
      new.is_blocked   := old.is_blocked;
      new.block_reason := old.block_reason;
      new.blocked_at   := old.blocked_at;
      new.blocked_by   := old.blocked_by;
      new.is_verified  := old.is_verified;
    end if;
  end if;
  return new;
end;
$$;


create or replace function public.expire_certifications()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  update certifications
     set is_expired = true
   where expiration_date is not null
     and expiration_date < today
     and is_expired is distinct from true;

  update profiles p
     set is_verified = null
   where p.is_verified = true
     and exists (
       select 1 from certifications c
        where c.professional_id = p.id
          and c.is_checked = true and c.is_active = true
     )
     and not exists (
       select 1 from certifications c
        where c.professional_id = p.id
          and c.is_checked = true and c.is_active = true
          and coalesce(c.is_expired, false) = false
     );
end;
$$;

revoke all on function public.expire_certifications() from public, anon, authenticated;

select cron.schedule(
  'zapp-expire-certifications',
  '5 3 * * *',
  $$ select public.expire_certifications(); $$
);

select public.expire_certifications();
