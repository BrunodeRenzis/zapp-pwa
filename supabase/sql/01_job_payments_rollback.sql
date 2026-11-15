drop trigger if exists trg_enforce_paid_job_start on jobs;
drop function if exists enforce_paid_job_start();

drop trigger if exists trg_release_job_payment on jobs;
drop function if exists release_job_payment();

drop function if exists request_withdrawal(text);

drop table if exists withdrawal_requests;
drop table if exists job_payments;
