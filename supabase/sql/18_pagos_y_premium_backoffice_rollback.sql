drop function if exists public.admin_set_platform_fees(numeric, numeric);

drop policy if exists "user_subscriptions: admin lee todo" on user_subscriptions;
drop policy if exists "subscription_payments: admin lee todo" on subscription_payments;
drop policy if exists "plans: admin lee todo" on plans;
drop policy if exists "platform_settings: admin lee" on platform_settings;
