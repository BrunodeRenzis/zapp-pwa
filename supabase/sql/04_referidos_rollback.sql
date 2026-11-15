drop trigger if exists trg_job_payment_benefits on job_payments;
drop function if exists handle_job_payment_benefits();

drop function if exists apply_referral_code(text);
drop function if exists check_referral_code(text);
drop function if exists get_my_referral_code();
drop function if exists generate_referral_code(uuid);
drop function if exists grant_referral_benefit(uuid, text, uuid);

alter table job_payments
  drop column if exists client_benefit_id,
  drop column if exists pro_benefit_id;

drop table if exists user_benefits;
drop table if exists referrals;
drop table if exists referral_codes;
