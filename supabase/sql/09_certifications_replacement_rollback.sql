-- =============================================================================
-- ZAPP — Revertir 09_certifications_replacement.sql
-- =============================================================================

drop policy if exists "certifications: eliminar rechazadas propias"
  on public.certifications;
