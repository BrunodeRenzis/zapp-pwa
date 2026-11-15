do $$
declare
  tipo_actual text;
begin
  select data_type
    into tipo_actual
    from information_schema.columns
   where table_schema = 'public'
     and table_name = 'job_quotes'
     and column_name = 'estimated_start_date';

  if tipo_actual is null then
    raise exception 'No se encontró public.job_quotes.estimated_start_date.';
  elsif tipo_actual in ('date', 'timestamp without time zone') then
    alter table public.job_quotes
      alter column estimated_start_date
      type timestamp with time zone
      using estimated_start_date::timestamp at time zone 'America/Argentina/Buenos_Aires';
  elsif tipo_actual <> 'timestamp with time zone' then
    raise exception 'Tipo inesperado para estimated_start_date: %. Se esperaba date o timestamp with time zone.', tipo_actual;
  end if;
end;
$$;
