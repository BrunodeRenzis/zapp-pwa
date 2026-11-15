create table if not exists job_payments (
  id                uuid primary key default gen_random_uuid(),
  job_id            uuid not null references jobs(id) on delete cascade,
  quote_id          uuid not null references job_quotes(id),
  client_id         uuid not null references profiles(id),
  professional_id   uuid not null references profiles(id),
  amount            numeric(12,2) not null,
  discount_amount   numeric(12,2) not null default 0,
  amount_paid       numeric(12,2) not null,
  platform_fee      numeric(12,2) not null,
  professional_net  numeric(12,2) not null,
  status            text not null default 'pending'
                    check (status in ('pending', 'approved', 'released', 'refunded')),
  mp_preference_id  text,
  mp_payment_id     text,
  mp_payment_type   text,
  created_at        timestamptz not null default now(),
  approved_at       timestamptz,
  released_at       timestamptz,
  refunded_at       timestamptz
);

create index if not exists job_payments_job_idx on job_payments (job_id);
create index if not exists job_payments_pro_idx on job_payments (professional_id, status);

alter table job_payments enable row level security;

drop policy if exists "job_payments: leer participantes" on job_payments;
create policy "job_payments: leer participantes"
  on job_payments for select
  to authenticated
  using (auth.uid() = client_id or auth.uid() = professional_id);


create table if not exists withdrawal_requests (
  id               uuid primary key default gen_random_uuid(),
  professional_id  uuid not null references profiles(id),
  amount           numeric(12,2) not null check (amount > 0),
  destination      text not null,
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
