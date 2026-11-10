-- =============================================================================
-- ZAPP — REVERTIR 20_presupuestar_solo_verificados.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Cualquier profesional vuelve a poder presupuestar desde la API, esté
-- verificado o no. Ojo: la app igual oculta "Enviar presupuesto" a quien no
-- está verificado; para sacar eso hay que volver atrás también el código.
-- =============================================================================


drop trigger if exists trg_require_verified_to_quote on job_quotes;
drop function if exists public.require_verified_to_quote();
