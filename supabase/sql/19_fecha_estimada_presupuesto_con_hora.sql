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
--   · Deja job_quotes.estimated_start_date como timestamp with time zone (así
--     está en la base). La app manda la hora elegida en UTC (toISOString) y,
--     al leerla, la muestra en la hora del teléfono.
--   · Si la columna todavía es `date`, las fechas guardadas quedan a las 00:00
--     de Argentina (su hora no se guardó nunca).
--   · Si ya es timestamp with time zone, no hace nada.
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
  elsif tipo_actual in ('date', 'timestamp without time zone') then
    -- Lo guardado hasta ahora es fecha (u hora) de Argentina
    alter table public.job_quotes
      alter column estimated_start_date
      type timestamp with time zone
      using estimated_start_date::timestamp at time zone 'America/Argentina/Buenos_Aires';
  elsif tipo_actual <> 'timestamp with time zone' then
    raise exception 'Tipo inesperado para estimated_start_date: %. Se esperaba date o timestamp with time zone.', tipo_actual;
  end if;
end;
$$;
