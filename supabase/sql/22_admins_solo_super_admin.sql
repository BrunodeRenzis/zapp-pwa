do $$
begin
  if to_regclass('public.user_roles') is null or to_regclass('public.roles') is null then
    raise exception 'Faltan las tablas user_roles o roles';
  end if;
  if to_regprocedure('public.is_admin(uuid)') is null then
    raise exception 'Falta la función is_admin(uuid) del backoffice';
  end if;
end $$;


create or replace function public.is_super_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = uid
      and r.name = 'super_admin'
      and (ur.expires_at is null or ur.expires_at > now())
  );
$$;

revoke all on function public.is_super_admin(uuid) from public, anon;
grant execute on function public.is_super_admin(uuid) to authenticated, service_role;


alter table public.user_roles enable row level security;

drop policy if exists "user_roles: admin gestiona" on public.user_roles;
drop policy if exists "user_roles: admin total" on public.user_roles;

drop policy if exists "user_roles: super admin saca el rol admin" on public.user_roles;
create policy "user_roles: super admin saca el rol admin"
  on public.user_roles
  for delete
  to authenticated
  using (
    public.is_super_admin(auth.uid())
    and role_id in (select id from public.roles where name = 'admin')
  );


drop function if exists public.get_admin_directory();

create function public.get_admin_directory()
returns table(user_id uuid, email text, full_name text, role_name text, invitation_pending boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'forbidden';
  end if;

  return query
  select
    ur.user_id,
    u.email::text,
    p.full_name,
    r.name::text as role_name,
    (u.last_sign_in_at is null) as invitation_pending
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  join auth.users u on u.id = ur.user_id
  left join public.profiles p on p.id = ur.user_id
  where r.name in ('admin', 'super_admin')
    and (ur.expires_at is null or ur.expires_at > now());
end;
$$;

revoke all on function public.get_admin_directory() from public, anon;
grant execute on function public.get_admin_directory() to authenticated;
