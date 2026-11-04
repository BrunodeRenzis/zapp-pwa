-- =============================================================================
-- ZAPP — El backoffice ve los pagos, las suscripciones Premium y cambia la comisión
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/18_pagos_y_premium_backoffice_rollback.sql
--
-- Por qué:
--   · Para saber cuánto cobró Zapp, quién tiene Premium o cambiar la comisión
--     había que entrar al Table Editor de Supabase.
--
-- Qué hace:
--   1. Los admins (is_admin del backoffice) ven todas las suscripciones, los
--      pagos de Premium y los planes. Los pagos de trabajos ya los ven (15).
--   2. platform_settings guarda quién cambió la comisión y cuándo.
--   3. admin_set_platform_fees(comisión, comisión Premium), solo para admins:
--      entre 0 y 50 %, y la de Premium no puede ser mayor que la general.
--      Vale para los pagos nuevos: los ya cobrados guardan su comisión.
--
-- Requiere: 05 (subscription_payments y premium_fee_percent) y la función
-- is_admin(uuid) del backoffice.
-- =============================================================================


-- ─── 0. Control: lo que se usa existe ────────────────────────────────────────

do $$
declare
  faltan text;
begin
  select string_agg(t, ', ')
    into faltan
    from unnest(array['user_subscriptions', 'subscription_payments', 'plans', 'platform_settings']) as t
   where to_regclass('public.' || t) is null;
  if faltan is not null then
    raise exception 'No se aplicó nada. Faltan estas tablas (¿se corrió el 05?): %', faltan;
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'platform_settings'
                    and column_name = 'premium_fee_percent') then
    raise exception 'No se aplicó nada. Falta platform_settings.premium_fee_percent (¿se corrió el 05?).';
  end if;
  if to_regprocedure('public.is_admin(uuid)') is null then
    raise exception 'No se aplicó nada. Falta la función is_admin(uuid) del backoffice.';
  end if;
end $$;


-- ─── 1. Los admins ven suscripciones, pagos de Premium y planes ──────────────

drop policy if exists "user_subscriptions: admin lee todo" on user_subscriptions;
create policy "user_subscriptions: admin lee todo"
  on user_subscriptions for select
  to authenticated
  using (public.is_admin(auth.uid()));

drop policy if exists "subscription_payments: admin lee todo" on subscription_payments;
create policy "subscription_payments: admin lee todo"
  on subscription_payments for select
  to authenticated
  using (public.is_admin(auth.uid()));

-- Los planes inactivos no los lee la app, pero el backoffice los muestra igual
drop policy if exists "plans: admin lee todo" on plans;
create policy "plans: admin lee todo"
  on plans for select
  to authenticated
  using (public.is_admin(auth.uid()));

drop policy if exists "platform_settings: admin lee" on platform_settings;
create policy "platform_settings: admin lee"
  on platform_settings for select
  to authenticated
  using (public.is_admin(auth.uid()));


-- ─── 2. Quién cambió la comisión y cuándo ────────────────────────────────────

alter table platform_settings add column if not exists updated_at timestamptz default now();
alter table platform_settings add column if not exists updated_by uuid references auth.users(id) on delete set null;


-- ─── 3. Cambiar la comisión ──────────────────────────────────────────────────

create or replace function public.admin_set_platform_fees(p_fee numeric, p_premium_fee numeric)
returns platform_settings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row platform_settings;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Solo un administrador puede cambiar la comisión';
  end if;
  if p_fee is null or p_premium_fee is null then
    raise exception 'Completá las dos comisiones';
  end if;
  if p_fee < 0 or p_fee > 50 or p_premium_fee < 0 or p_premium_fee > 50 then
    raise exception 'La comisión tiene que estar entre 0 y 50 %%';
  end if;
  if p_premium_fee > p_fee then
    raise exception 'La comisión Premium no puede ser mayor que la general';
  end if;

  -- Es una sola fila de configuración. El "where true" es obligatorio: Supabase
  -- (pg-safeupdate) no deja hacer un UPDATE sin WHERE en lo que llega por la API.
  update platform_settings
     set platform_fee_percent = round(p_fee, 2),
         premium_fee_percent  = round(p_premium_fee, 2),
         updated_at           = now(),
         updated_by           = auth.uid()
   where true;

  if not found then
    insert into platform_settings (platform_fee_percent, premium_fee_percent, updated_at, updated_by)
    values (round(p_fee, 2), round(p_premium_fee, 2), now(), auth.uid());
  end if;

  select * into v_row from platform_settings order by updated_at desc nulls last limit 1;
  return v_row;
end;
$$;

revoke all on function public.admin_set_platform_fees(numeric, numeric) from public, anon;
grant execute on function public.admin_set_platform_fees(numeric, numeric) to authenticated;
