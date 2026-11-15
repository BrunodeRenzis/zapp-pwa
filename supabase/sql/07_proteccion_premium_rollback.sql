drop trigger if exists trg_protect_profile_fields on profiles;
drop function if exists protect_profile_fields();

drop trigger if exists trg_protect_user_subscriptions on user_subscriptions;
drop function if exists protect_user_subscriptions();

select cron.schedule(
  'zapp-expire-subscriptions',
  '0 * * * *',
  $$ select public.expire_subscriptions(); $$
);
