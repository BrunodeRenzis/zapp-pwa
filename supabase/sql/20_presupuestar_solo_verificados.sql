create or replace function public.require_verified_to_quote()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user = 'authenticated'
     and not exists (
       select 1 from profiles p
        where p.id = new.professional_id
          and p.is_verified = true
     ) then
    raise exception 'Tu perfil todavía no está verificado: vas a poder presupuestar cuando el equipo de Zapp lo apruebe.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_require_verified_to_quote on job_quotes;
create trigger trg_require_verified_to_quote
  before insert on job_quotes
  for each row execute function public.require_verified_to_quote();

