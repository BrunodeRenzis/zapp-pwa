create table if not exists subscription_payments (
  mp_payment_id  text primary key,
  user_id        uuid not null references profiles(id) on delete cascade,
  plan_id        uuid not null references plans(id),
  amount         numeric(12,2) not null,
  created_at     timestamptz not null default now()
);

create index if not exists subscription_payments_user_idx on subscription_payments (user_id);

alter table subscription_payments enable row level security;

drop policy if exists "subscription_payments: leer propios" on subscription_payments;
create policy "subscription_payments: leer propios"
  on subscription_payments for select to authenticated
  using (auth.uid() = user_id);


create or replace function apply_subscription_payment(
  p_mp_payment_id text,
  p_user_id       uuid,
  p_plan_id       uuid,
  p_amount        numeric
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub user_subscriptions;
begin
  insert into subscription_payments (mp_payment_id, user_id, plan_id, amount)
  values (p_mp_payment_id, p_user_id, p_plan_id, p_amount)
  on conflict (mp_payment_id) do nothing;
  if not found then
    return false;
  end if;

  select * into v_sub
    from user_subscriptions
   where user_id = p_user_id
   order by created_at desc
   limit 1
     for update;

  if found and v_sub.ends_at > now() and v_sub.status <> 'expired' then
    update user_subscriptions
       set plan_id = p_plan_id,
           status  = 'active',
           ends_at = v_sub.ends_at + interval '30 days'
     where id = v_sub.id;
  elsif found then
    update user_subscriptions
       set plan_id   = p_plan_id,
           status    = 'active',
           starts_at = now(),
           ends_at   = now() + interval '30 days'
     where id = v_sub.id;
  else
    insert into user_subscriptions (user_id, plan_id, status, starts_at, ends_at)
    values (p_user_id, p_plan_id, 'active', now(), now() + interval '30 days');
  end if;

  update profiles set is_premium = true where id = p_user_id;
  return true;
end;
$$;

revoke all on function apply_subscription_payment(text, uuid, uuid, numeric) from public, anon, authenticated;
grant execute on function apply_subscription_payment(text, uuid, uuid, numeric) to service_role;


create or replace function cancel_my_subscription()
returns user_subscriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub user_subscriptions;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;

  update user_subscriptions
     set status = 'cancelled'
   where user_id = auth.uid()
     and status = 'active'
     and ends_at > now()
  returning * into v_sub;

  if not found then
    raise exception 'No tenés una suscripción activa para cancelar';
  end if;

  return v_sub;
end;
$$;

revoke all on function cancel_my_subscription() from public, anon;
grant execute on function cancel_my_subscription() to authenticated;


create or replace function expire_subscriptions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  with expired as (
    update user_subscriptions
       set status = 'expired'
     where status in ('active', 'cancelled')
       and ends_at is not null
       and ends_at <= now()
    returning user_id
  )
  update profiles
     set is_premium = false
   where id in (select user_id from expired);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function expire_subscriptions() from public, anon, authenticated;

create extension if not exists pg_cron;

select cron.schedule(
  'zapp-expire-subscriptions',
  '0 * * * *',
  $$ select public.expire_subscriptions(); $$
);

select expire_subscriptions();


alter table platform_settings
  add column if not exists premium_fee_percent numeric(5,2) not null default 5;
