-- =============================================================================
-- ZAPP — Revertir 10_certificaciones_reemplazo.sql
-- =============================================================================

drop policy if exists "certifications: eliminar rechazadas propias"
  on public.certifications;
