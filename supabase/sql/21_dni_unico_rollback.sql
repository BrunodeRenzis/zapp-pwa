-- =============================================================================
-- ZAPP — REVERTIR 21_dni_unico.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Se vuelven a poder crear cuentas con un DNI repetido. La app deja de avisarlo
-- en el primer paso del registro (si no encuentra dni_exists, sigue de largo).
-- =============================================================================


drop trigger if exists trg_prevent_duplicate_dni on profiles;
drop function if exists public.prevent_duplicate_dni();
drop function if exists public.dni_exists(text);
