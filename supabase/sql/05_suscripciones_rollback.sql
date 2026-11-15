do $$
begin
  perform cron.unschedule('zapp-expire-subscriptions');
exception when others then
  null;
end;
$$;

drop function if exists expire_subscriptions();
drop function if exists cancel_my_subscription();
drop function if exists apply_subscription_payment(text, uuid, uuid, numeric);

drop table if exists subscription_payments;

alter table platform_settings drop column if exists premium_fee_percent;
