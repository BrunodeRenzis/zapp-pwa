create table if not exists referral_codes (
  user_id     uuid primary key references profiles(id) on delete cascade,
  code        text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists referrals (
  id                 uuid primary key default gen_random_uuid(),
  referrer_id        uuid not null references profiles(id) on delete cascade,
  referred_id        uuid not null unique references profiles(id) on delete cascade,
  status             text not null default 'pending'
                     check (status in ('pending', 'completed')),
  qualifying_job_id  uuid references jobs(id) on delete set null,
  created_at         timestamptz not null default now(),
  completed_at       timestamptz,
  check (referrer_id <> referred_id)
);

create index if not exists referrals_referrer_idx on referrals (referrer_id);

create table if not exists user_benefits (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references profiles(id) on delete cascade,
  referral_id     uuid references referrals(id) on delete set null,
  type            text not null check (type in ('client_discount', 'commission_waiver')),
  reason          text not null check (reason in ('welcome', 'referral_reward')),
  percent         numeric(5,2) not null,
  max_amount      numeric(12,2) not null,
  status          text not null default 'available' check (status in ('available', 'used')),
  expires_at      timestamptz not null,
  used_on_job_id  uuid references jobs(id) on delete set null,
  used_at         timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists user_benefits_user_idx on user_benefits (user_id, status);

alter table job_payments
  add column if not exists client_benefit_id uuid references user_benefits(id) on delete set null,
  add column if not exists pro_benefit_id    uuid references user_benefits(id) on delete set null;


alter table referral_codes enable row level security;
alter table referrals      enable row level security;
alter table user_benefits  enable row level security;

drop policy if exists "referral_codes: leer propio" on referral_codes;
create policy "referral_codes: leer propio"
  on referral_codes for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "referrals: leer participantes" on referrals;
create policy "referrals: leer participantes"
  on referrals for select to authenticated
  using (auth.uid() = referrer_id or auth.uid() = referred_id);

drop policy if exists "user_benefits: leer propios" on user_benefits;
create policy "user_benefits: leer propios"
  on user_benefits for select to authenticated
  using (auth.uid() = user_id);


create or replace function grant_referral_benefit(p_user_id uuid, p_reason text, p_referral_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select role::text into v_role from profiles where id = p_user_id;

  insert into user_benefits (user_id, referral_id, type, reason, percent, max_amount, expires_at)
  values (
    p_user_id,
    p_referral_id,
    case when v_role = 'professional' then 'commission_waiver' else 'client_discount' end,
    p_reason,
    case when v_role = 'professional' then 100 else 10 end,
    10000,
    now() + interval '90 days'
  );
end;
$$;

create or replace function generate_referral_code(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefix text;
  v_code   text;
begin
  select left(
           regexp_replace(
             translate(upper(split_part(coalesce(full_name, ''), ' ', 1)), 'ÁÉÍÓÚÜÑ', 'AEIOUUN'),
             '[^A-Z]', '', 'g'),
           5)
    into v_prefix
    from profiles
   where id = p_user_id;

  if coalesce(v_prefix, '') = '' then
    v_prefix := 'ZAPP';
  end if;

  loop
    v_code := v_prefix || upper(substr(md5(gen_random_uuid()::text), 1, 3));
    exit when not exists (select 1 from referral_codes where code = v_code);
  end loop;

  return v_code;
end;
$$;

revoke all on function grant_referral_benefit(uuid, text, uuid) from public, anon, authenticated;
revoke all on function generate_referral_code(uuid) from public, anon, authenticated;


create or replace function get_my_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_code text;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select code into v_code from referral_codes where user_id = v_uid;
  if v_code is null then
    insert into referral_codes (user_id, code)
    values (v_uid, generate_referral_code(v_uid))
    on conflict (user_id) do nothing;
    select code into v_code from referral_codes where user_id = v_uid;
  end if;

  return v_code;
end;
$$;

create or replace function check_referral_code(p_code text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select split_part(p.full_name, ' ', 1)
    from referral_codes rc
    join profiles p on p.id = rc.user_id
   where rc.code = upper(trim(p_code));
$$;

create or replace function apply_referral_code(p_code text)
returns user_benefits
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid          uuid := auth.uid();
  v_me           profiles;
  v_referrer_id  uuid;
  v_referrer_dni text;
  v_referral_id  uuid;
  v_benefit      user_benefits;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select * into v_me from profiles where id = v_uid;
  if not found then
    raise exception 'Perfil no encontrado';
  end if;

  select user_id into v_referrer_id from referral_codes where code = upper(trim(p_code));
  if v_referrer_id is null then
    raise exception 'El código de invitación no existe';
  end if;
  if v_referrer_id = v_uid then
    raise exception 'No podés usar tu propio código';
  end if;

  if v_me.created_at < now() - interval '7 days' then
    raise exception 'El código solo se puede usar al crear la cuenta';
  end if;
  if exists (select 1 from referrals where referred_id = v_uid) then
    raise exception 'Ya usaste un código de invitación';
  end if;

  select dni into v_referrer_dni from profiles where id = v_referrer_id;
  if v_me.dni is not null and (
       v_me.dni = v_referrer_dni
       or exists (select 1 from profiles where dni = v_me.dni and id <> v_uid)
     ) then
    raise exception 'No se puede aplicar el código a esta cuenta';
  end if;

  insert into referrals (referrer_id, referred_id)
  values (v_referrer_id, v_uid)
  returning id into v_referral_id;

  perform grant_referral_benefit(v_uid, 'welcome', v_referral_id);

  select * into v_benefit
    from user_benefits
   where referral_id = v_referral_id and user_id = v_uid;

  return v_benefit;
end;
$$;

revoke all on function get_my_referral_code() from public, anon;
grant execute on function get_my_referral_code() to authenticated;

revoke all on function check_referral_code(text) from public;
grant execute on function check_referral_code(text) to anon, authenticated;

revoke all on function apply_referral_code(text) from public, anon;
grant execute on function apply_referral_code(text) to authenticated;


create or replace function handle_job_payment_benefits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_participant uuid;
  v_referral    referrals;
  v_rewarded    integer;
begin
  if new.status = 'approved' and old.status = 'pending' then
    update user_benefits
       set status = 'used', used_on_job_id = new.job_id, used_at = now()
     where id in (new.client_benefit_id, new.pro_benefit_id)
       and status = 'available';
  end if;

  if new.status = 'refunded' and old.status is distinct from 'refunded' then
    update user_benefits
       set status = 'available', used_on_job_id = null, used_at = null
     where id in (new.client_benefit_id, new.pro_benefit_id)
       and used_on_job_id = new.job_id;
  end if;

  if new.status = 'released' and old.status is distinct from 'released' then
    foreach v_participant in array array[new.client_id, new.professional_id] loop
      select * into v_referral
        from referrals
       where referred_id = v_participant and status = 'pending'
         for update;

      if found then
        update referrals
           set status = 'completed', qualifying_job_id = new.job_id, completed_at = now()
         where id = v_referral.id;

        select count(*) into v_rewarded
          from user_benefits
         where user_id = v_referral.referrer_id and reason = 'referral_reward';

        if v_rewarded < 10 then
          perform grant_referral_benefit(v_referral.referrer_id, 'referral_reward', v_referral.id);
        end if;
      end if;
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_job_payment_benefits on job_payments;
create trigger trg_job_payment_benefits
  after update of status on job_payments
  for each row execute function handle_job_payment_benefits();
