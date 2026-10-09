-- =============================================================================
-- ZAPP — Pagos reales de trabajos (MercadoPago) + Mis ganancias
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
--
-- Todo es ADITIVO: no cambia el comportamiento del flujo actual de master.
-- Se puede volver a ejecutar sin errores (usa IF NOT EXISTS / DROP IF EXISTS).
-- =============================================================================


-- ─── 1. PAGOS DE TRABAJOS ────────────────────────────────────────────────────
-- Un registro por intento de pago. Lo escriben solo las Edge Functions
-- (service role) y los triggers; el frontend únicamente lo lee.

create table if not exists job_payments (
  id                uuid primary key default gen_random_uuid(),
  job_id            uuid not null references jobs(id) on delete cascade,
  quote_id          uuid not null references job_quotes(id),
  client_id         uuid not null references profiles(id),
  professional_id   uuid not null references profiles(id),
  amount            numeric(12,2) not null,           -- monto del presupuesto
  discount_amount   numeric(12,2) not null default 0, -- descuento al cliente (referidos)
  amount_paid       numeric(12,2) not null,           -- lo que paga el cliente
  platform_fee      numeric(12,2) not null,           -- comisión de la plataforma
  professional_net  numeric(12,2) not null,           -- lo que le corresponde al profesional
  status            text not null default 'pending'
                    check (status in ('pending', 'approved', 'released', 'refunded')),
  mp_preference_id  text,
  mp_payment_id     text,
  mp_payment_type   text,                             -- account_money, credit_card, ...
  created_at        timestamptz not null default now(),
  approved_at       timestamptz,
  released_at       timestamptz,
  refunded_at       timestamptz
);

create index if not exists job_payments_job_idx on job_payments (job_id);
create index if not exists job_payments_pro_idx on job_payments (professional_id, status);

alter table job_payments enable row level security;

-- Cliente y profesional del trabajo pueden ver su pago. No hay policies de
-- escritura: nadie inserta ni modifica pagos desde el frontend.
drop policy if exists "job_payments: leer participantes" on job_payments;
create policy "job_payments: leer participantes"
  on job_payments for select
  to authenticated
  using (auth.uid() = client_id or auth.uid() = professional_id);


-- ─── 2. SOLICITUDES DE RETIRO ────────────────────────────────────────────────
-- El profesional pide retirar su saldo disponible; alguien de Zapp transfiere
-- desde MercadoPago y marca la solicitud como 'paid' (Table Editor).

create table if not exists withdrawal_requests (
  id               uuid primary key default gen_random_uuid(),
  professional_id  uuid not null references profiles(id),
  amount           numeric(12,2) not null check (amount > 0),
  destination      text not null,                     -- CVU o alias
  status           text not null default 'requested'
                   check (status in ('requested', 'paid', 'rejected')),
  created_at       timestamptz not null default now(),
  paid_at          timestamptz
);

create index if not exists withdrawal_requests_pro_idx on withdrawal_requests (professional_id);

alter table withdrawal_requests enable row level security;

drop policy if exists "withdrawals: leer propios" on withdrawal_requests;
create policy "withdrawals: leer propios"
  on withdrawal_requests for select
  to authenticated
  using (auth.uid() = professional_id);


-- ─── 3. LIBERAR EL PAGO CUANDO EL TRABAJO SE COMPLETA ────────────────────────
-- Cuando el cliente confirma que el trabajo está terminado (status → completed),
-- el pago pasa de "en garantía" (approved) a "disponible" (released).

create or replace function release_job_payment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    update job_payments
       set status = 'released', released_at = now()
     where job_id = new.id
       and status = 'approved';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_release_job_payment on jobs;
create trigger trg_release_job_payment
  after update of status on jobs
  for each row execute function release_job_payment();


-- ─── 4. SOLICITAR RETIRO (el saldo se valida en el servidor) ─────────────────
-- Retira TODO el saldo disponible: pagos liberados menos retiros ya pedidos o
-- pagados. Los retiros rechazados devuelven el monto al saldo disponible.

create or replace function request_withdrawal(p_destination text)
returns withdrawal_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_released  numeric;
  v_withdrawn numeric;
  v_available numeric;
  v_row       withdrawal_requests;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;
  if coalesce(trim(p_destination), '') = '' then
    raise exception 'Ingresá un CVU o alias';
  end if;

  -- Serializa pedidos simultáneos del mismo profesional (evita retirar dos veces)
  perform pg_advisory_xact_lock(hashtext(v_uid::text));

  select coalesce(sum(professional_net), 0) into v_released
    from job_payments
   where professional_id = v_uid and status = 'released';

  select coalesce(sum(amount), 0) into v_withdrawn
    from withdrawal_requests
   where professional_id = v_uid and status in ('requested', 'paid');

  v_available := v_released - v_withdrawn;
  if v_available <= 0 then
    raise exception 'No tenés saldo disponible para retirar';
  end if;

  insert into withdrawal_requests (professional_id, amount, destination)
  values (v_uid, v_available, trim(p_destination))
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function request_withdrawal(text) from public, anon;
grant execute on function request_withdrawal(text) to authenticated;
