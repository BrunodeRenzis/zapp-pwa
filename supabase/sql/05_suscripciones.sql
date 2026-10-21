-- =============================================================================
-- ZAPP — Premium como pase de 30 días + comisión menor para Premium
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/05_suscripciones_rollback.sql
--
-- Modelo:
--   · Cada pago de Premium suma 30 días. Si se renueva antes de vencer, se
--     suman al vencimiento vigente (no se pierden días).
--   · Cancelar no corta el Premium: sigue hasta el vencimiento ya pagado.
--   · Al vencer, la suscripción pasa a 'expired' y se apaga profiles.is_premium.
-- =============================================================================


-- ─── 1. HISTORIAL DE PAGOS DE PREMIUM ────────────────────────────────────────
-- Un registro por pago. Además de historial, garantiza que una notificación
-- repetida de MercadoPago no sume el período dos veces.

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


-- ─── 2. APLICAR UN PAGO DE PREMIUM (lo llama mp-webhook) ─────────────────────
-- Todo en una transacción: si algo falla, no queda el pago registrado a medias
-- y el reintento de MercadoPago lo vuelve a procesar.

create or replace function apply_subscription_payment(
  p_mp_payment_id text,
  p_user_id       uuid,
  p_plan_id       uuid,
  p_amount        numeric
)
returns boolean  -- false si ese pago ya se había aplicado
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
    return false;  -- notificación repetida: este período ya se sumó
  end if;

  select * into v_sub
    from user_subscriptions
   where user_id = p_user_id
   order by created_at desc
   limit 1
     for update;

  if found and v_sub.ends_at > now() and v_sub.status <> 'expired' then
    -- Renovación a tiempo: +30 días sobre el vencimiento, se conserva el "desde"
    update user_subscriptions
       set plan_id = p_plan_id,
           status  = 'active',
           ends_at = v_sub.ends_at + interval '30 days'
     where id = v_sub.id;
  elsif found then
    -- Ya había vencido: arranca un período nuevo desde hoy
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


-- ─── 3. CANCELAR LA SUSCRIPCIÓN (desde la app) ───────────────────────────────
-- No corta el Premium: se mantiene hasta el vencimiento y después vence solo.
-- Renovar (pagar de nuevo) la vuelve a dejar activa.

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


-- ─── 4. VENCIMIENTO AUTOMÁTICO (cada hora) ───────────────────────────────────
-- Marca como vencidas las suscripciones cuyo período terminó y apaga el flag
-- is_premium (lo usan búsqueda, badges y funciones Premium de toda la app).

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

-- pg_cron viene incluido en Supabase. Si esta línea falla, activá "pg_cron" en
-- Database → Extensions y volvé a correr el script.
create extension if not exists pg_cron;

-- Con el mismo nombre, volver a correr el script actualiza la tarea (no la duplica)
select cron.schedule(
  'zapp-expire-subscriptions',
  '0 * * * *',
  $$ select public.expire_subscriptions(); $$
);

-- Vencer ya lo que esté vencido
select expire_subscriptions();


-- ─── 5. COMISIÓN MENOR PARA PROFESIONALES PREMIUM ────────────────────────────
-- Se cambia el valor en platform_settings sin tocar código.

alter table platform_settings
  add column if not exists premium_fee_percent numeric(5,2) not null default 5;
