-- =============================================================================
-- ZAPP — Guardar la fecha estimada del presupuesto también con hora
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/19_fecha_estimada_presupuesto_con_hora_rollback.sql
--
-- Por qué:
--   · El formulario permite elegir fecha y hora, pero si la columna es `date`
--     PostgreSQL descarta la hora y al leerla aparece 00:00.
--
-- Qué hace:
--   · Convierte job_quotes.estimated_start_date a timestamp without time zone,
--     para conservar el horario local elegido en el formulario.
--   · Las fechas ya guardadas no tienen una hora recuperable y quedan a 00:00.
-- =============================================================================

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
  elsif tipo_actual = 'date' then
    alter table public.job_quotes
      alter column estimated_start_date
      type timestamp without time zone
      using estimated_start_date::timestamp without time zone;
  elsif tipo_actual <> 'timestamp without time zone' then
    raise exception 'Tipo inesperado para estimated_start_date: %. Se esperaba date o timestamp without time zone.', tipo_actual;
  end if;
end;
$$;
