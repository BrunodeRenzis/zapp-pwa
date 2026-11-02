-- =============================================================================
-- ZAPP — REVERTIR 12_rubros_nuevos.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Desactiva los 6 rubros nuevos en vez de borrarlos: si algún profesional o
-- trabajo ya los usa, sus datos siguen siendo válidos. La app solo lista los
-- rubros activos, así que dejan de aparecer para elegir y en los filtros.
-- =============================================================================


update service_categories
   set is_active = false
 where lower(name) in ('cerrajero', 'fumigador', 'herrero', 'jardinero', 'techista', 'técnico de aire acondicionado');
