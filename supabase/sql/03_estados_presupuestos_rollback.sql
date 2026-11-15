drop trigger if exists trg_mark_job_quoted on job_quotes;
drop function if exists mark_job_quoted();
drop function if exists job_quote_counts(uuid[]);
