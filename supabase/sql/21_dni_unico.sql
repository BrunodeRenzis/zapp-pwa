create or replace function public.dni_exists(p_dni text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles
     where dni = nullif(regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'), '')
  );
$$;

revoke all on function public.dni_exists(text) from public;
grant execute on function public.dni_exists(text) to anon, authenticated;


create or replace function public.prevent_duplicate_dni()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dni text := nullif(trim(new.dni), '');
begin
  if v_dni is null or (tg_op = 'UPDATE' and new.dni is not distinct from old.dni) then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('zapp_profiles_dni:' || v_dni));
  if exists (select 1 from profiles where dni = v_dni and id <> new.id) then
    raise exception 'Ya existe una cuenta con ese DNI.' using errcode = '23505';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_duplicate_dni on profiles;
create trigger trg_prevent_duplicate_dni
  before insert or update of dni on profiles
  for each row
  when (new.dni is not null)
  execute function public.prevent_duplicate_dni();

