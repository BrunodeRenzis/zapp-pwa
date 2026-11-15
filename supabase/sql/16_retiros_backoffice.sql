do $$
begin
  if to_regclass('public.withdrawal_requests') is null then
    raise exception 'No se aplicó nada. Falta la tabla withdrawal_requests (¿se corrió el 01?).';
  end if;
  if to_regprocedure('public.is_admin(uuid)') is null then
    raise exception 'No se aplicó nada. Falta la función is_admin(uuid) del backoffice.';
  end if;
end $$;


drop policy if exists "withdrawals: admin lee todo" on withdrawal_requests;
create policy "withdrawals: admin lee todo"
  on withdrawal_requests for select
  to authenticated
  using (public.is_admin(auth.uid()));


alter table withdrawal_requests add column if not exists resolved_by uuid references auth.users(id) on delete set null;
alter table withdrawal_requests add column if not exists resolved_at timestamptz;
alter table withdrawal_requests add column if not exists admin_note text;

create index if not exists withdrawal_requests_status_idx on withdrawal_requests (status);


create or replace function public.admin_resolve_withdrawal(p_id uuid, p_decision text, p_note text default null)
returns withdrawal_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row   withdrawal_requests;
  v_nota  text := nullif(trim(p_note), '');
  v_monto text;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Solo un administrador puede resolver retiros';
  end if;
  if p_decision is null or p_decision not in ('paid', 'rejected') then
    raise exception 'Decisión inválida: %', p_decision;
  end if;
  if p_decision = 'rejected' and v_nota is null then
    raise exception 'Escribí el motivo del rechazo: se lo avisamos al profesional';
  end if;

  select * into v_row from withdrawal_requests where id = p_id for update;
  if not found then
    raise exception 'Pedido de retiro no encontrado';
  end if;
  if v_row.status <> 'requested' then
    raise exception 'Este pedido ya fue resuelto (estado: %)', v_row.status;
  end if;

  update withdrawal_requests
     set status      = p_decision,
         paid_at     = case when p_decision = 'paid' then now() end,
         resolved_by = auth.uid(),
         resolved_at = now(),
         admin_note  = v_nota
   where id = p_id
  returning * into v_row;

  v_monto := regexp_replace('$ ' || translate(to_char(v_row.amount, 'FM999,999,999,990.00'), ',.', '.,'), ',00$', '');

  insert into notification_queue (user_id, title, message, type)
  values (
    v_row.professional_id,
    case p_decision when 'paid' then 'Te transferimos tu retiro' else 'No pudimos hacer tu retiro' end,
    case p_decision
      when 'paid' then format('Transferimos %s a %s.', v_monto, v_row.destination)
      else format('No pudimos transferir %s a %s: %s. El monto volvió a tu saldo disponible.', v_monto, v_row.destination, v_nota)
    end,
    'general'
  );

  return v_row;
end;
$$;

revoke all on function public.admin_resolve_withdrawal(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_withdrawal(uuid, text, text) to authenticated;
