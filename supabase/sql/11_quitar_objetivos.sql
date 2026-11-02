-- =============================================================================
-- ZAPP — Quitar los objetivos semanales de la base
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores.
--
-- Por qué:
--   · Zapp no va a tener objetivos semanales. La app dejó de usar estas tablas
--     en el commit 194e79a y ningún SQL del repo las crea: solo quedan en la base.
--
-- Qué hace:
--   1. Controla que nada de la base las siga usando. Si algo las usa, frena con
--      un error que lo nombra y no borra nada.
--   2. Borra objective_progress y professional_objectives con sus datos.
--
-- Por qué el control:
--   · Postgres no avisa si una función nombra una tabla borrada: recién falla
--     cuando se ejecuta. Un trigger así podría romper, por ejemplo, terminar
--     un trabajo o dejar una reseña.
--
-- Alcance del control:
--   · Mira solo la base. El código del backoffice (zapp-admin) no está en este
--     repo: el README no nombra estas tablas entre las que usa, pero no se pudo
--     comprobar en su código.
--
-- NO tiene archivo para revertir: las tablas no están en el repo y los datos
-- borrados no se recuperan.
-- =============================================================================


-- ─── 1. Control: nada puede seguir usando estas tablas ───────────────────────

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

  -- pg_cron puede no estar instalado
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


-- ─── 2. Tablas (primero la que apunta a la otra) ─────────────────────────────
-- Sin cascade: si una vista u otra tabla depende de ellas, frena en vez de
-- llevársela puesta.

drop table if exists objective_progress;
drop table if exists professional_objectives;
