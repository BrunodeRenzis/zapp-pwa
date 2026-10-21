-- =============================================================================
-- ZAPP — REVERTIR 06_favoritos.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
-- Borra la tabla de favoritos (sus policies e índices se borran con ella).
-- =============================================================================

drop table if exists favorite_professionals;
