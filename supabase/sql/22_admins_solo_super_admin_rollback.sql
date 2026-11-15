drop policy if exists "user_roles: super admin saca el rol admin" on public.user_roles;

drop policy if exists "user_roles: admin gestiona" on public.user_roles;
create policy "user_roles: admin gestiona"
  on public.user_roles
  for all
  to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

drop policy if exists "user_roles: admin total" on public.user_roles;
create policy "user_roles: admin total"
  on public.user_roles
  for all
  to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

drop function if exists public.get_admin_directory();

create function public.get_admin_directory()
returns table(user_id uuid, email text, full_name text, role_name text)
language plpgsql
stable
security definer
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
    r.name::text as role_name
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  join auth.users u on u.id = ur.user_id
  left join public.profiles p on p.id = ur.user_id
  where r.name in ('admin', 'super_admin')
    and (ur.expires_at is null or ur.expires_at > now());
end;
$$;

grant execute on function public.get_admin_directory() to authenticated;

drop function if exists public.is_super_admin(uuid);
