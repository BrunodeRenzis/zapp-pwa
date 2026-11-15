do $$
declare
  funciones text;
  tareas text;
begin
  select string_agg(p.oid::regprocedure::text, ', ')
    into funciones
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname not in ('pg_catalog', 'information_schema')
     and (p.prosrc ilike '%objective_progress%' or p.prosrc ilike '%professional_objectives%');

  if funciones is not null then
    raise exception 'No se borró nada. Estas funciones usan las tablas de objetivos: %', funciones;
  end if;

  if to_regclass('cron.job') is not null then
    execute $q$
      select string_agg(jobname, ', ')
        from cron.job
       where command ilike '%objective_progress%' or command ilike '%professional_objectives%'
    $q$ into tareas;

    if tareas is not null then
      raise exception 'No se borró nada. Estas tareas programadas usan las tablas de objetivos: %', tareas;
    end if;
  end if;
end $$;


drop table if exists objective_progress;
drop table if exists professional_objectives;
