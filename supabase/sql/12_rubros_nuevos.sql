-- =============================================================================
-- ZAPP — Rubros nuevos: de 6 a 12
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/12_rubros_nuevos_rollback.sql
--
-- Por qué:
--   · Con 6 rubros quedaban afuera oficios muy pedidos. Se suman 6 para llegar
--     a 12: Cerrajero, Fumigador, Herrero, Jardinero, Techista y Técnico de
--     aire acondicionado.
--
-- Qué NO cambia:
--   · Los 6 rubros que ya existen, ni los profesionales y trabajos que los usan.
--   · La app no necesita otro cambio para mostrarlos: lee los rubros activos de
--     esta tabla y cada uno tiene su ícono en CategoryIcon.vue.
-- =============================================================================


-- Si un rubro ya existe con ese nombre (aunque esté desactivado), lo reactiva
-- en vez de duplicarlo.
update service_categories c
   set is_active = true
  from (values
    ('Cerrajero'), ('Fumigador'), ('Herrero'), ('Jardinero'), ('Techista'), ('Técnico de aire acondicionado')
  ) as nuevo(name)
 where lower(c.name) = lower(nuevo.name);

insert into service_categories (name, description, is_active)
select nuevo.name, nuevo.description, true
  from (values
    ('Cerrajero',                     'Aperturas, cambio de cerraduras y copias de llaves'),
    ('Fumigador',                     'Control de plagas e insectos'),
    ('Herrero',                       'Rejas, portones y estructuras metálicas'),
    ('Jardinero',                     'Corte de pasto, poda y mantenimiento de jardines'),
    ('Techista',                      'Reparación e impermeabilización de techos'),
    ('Técnico de aire acondicionado', 'Instalación, carga de gas y service de equipos')
  ) as nuevo(name, description)
 where not exists (
   select 1 from service_categories c where lower(c.name) = lower(nuevo.name)
 );
