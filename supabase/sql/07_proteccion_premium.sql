create or replace function protect_profile_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated'
     and pg_trigger_depth() = 1
     and new.id = auth.uid() then
    if tg_op = 'INSERT' then
      new.is_premium   := false;
      new.is_blocked   := false;
      new.block_reason := null;
      new.blocked_at   := null;
      new.blocked_by   := null;
    else
      new.is_premium   := old.is_premium;
      new.is_blocked   := old.is_blocked;
      new.block_reason := old.block_reason;
      new.blocked_at   := old.blocked_at;
      new.blocked_by   := old.blocked_by;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_fields on profiles;
create trigger trg_protect_profile_fields
  before insert or update on profiles
  for each row execute function protect_profile_fields();


create or replace function protect_user_subscriptions()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated'
     and pg_trigger_depth() = 1
     and coalesce(new.user_id, old.user_id) = auth.uid() then
    raise exception 'La suscripción solo se modifica con un pago confirmado o desde "Mi suscripción"';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_protect_user_subscriptions on user_subscriptions;
create trigger trg_protect_user_subscriptions
  before insert or update or delete on user_subscriptions
  for each row execute function protect_user_subscriptions();


select cron.schedule(
  'zapp-expire-subscriptions',
  '*/10 * * * *',
  $$ select public.expire_subscriptions(); $$
);
