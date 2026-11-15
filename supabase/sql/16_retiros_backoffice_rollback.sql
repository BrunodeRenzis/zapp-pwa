drop function if exists public.admin_resolve_withdrawal(uuid, text, text);

drop policy if exists "withdrawals: admin lee todo" on withdrawal_requests;
