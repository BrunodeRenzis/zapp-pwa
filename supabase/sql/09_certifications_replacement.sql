-- =============================================================================
-- ZAPP — Permitir consultar y eliminar acreditaciones rechazadas propias
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/09_certifications_replacement_rollback.sql
-- =============================================================================

drop policy if exists "certifications: eliminar rechazadas propias"
  on public.certifications;

drop policy if exists "certifications: leer propias"
  on public.certifications;

create policy "certifications: leer propias"
  on public.certifications
  for select
  to authenticated
  using (auth.uid() = professional_id);

create policy "certifications: eliminar rechazadas propias"
  on public.certifications
  for delete
  to authenticated
  using (
    auth.uid() = professional_id
    and is_checked = true
    and is_active = false
  );
