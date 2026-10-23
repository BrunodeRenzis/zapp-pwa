-- =============================================================================
-- ZAPP — REVERTIR 09_acreditaciones.sql
-- Ejecutar en: Dashboard → SQL Editor → New query → Run
--
-- Deja las policies, la protección del perfil y las tareas como estaban antes.
-- Los datos NO se deshacen: las acreditaciones marcadas como vencidas y los
-- perfiles que volvieron a "pendiente de verificación" quedan así (el
-- backoffice puede volver a verificarlos).
-- =============================================================================


-- ─── 1. Policies de certifications como estaban ──────────────────────────────

drop policy if exists "El profesional puede crear sus certificaciones" on certifications;
create policy "El profesional puede crear sus certificaciones"
  on certifications for insert
  to public
  with check (auth.uid() = professional_id);

drop policy if exists "Los profesionales pueden subir certificaciones" on certifications;
create policy "Los profesionales pueden subir certificaciones"
  on certifications for insert
  to public
  with check (auth.uid() = professional_id);

drop policy if exists "Los profesionales pueden actualizar sus certificaciones" on certifications;
create policy "Los profesionales pueden actualizar sus certificaciones"
  on certifications for update
  to public
  using (auth.uid() = professional_id)
  with check (auth.uid() = professional_id);


-- ─── 2. Protección del perfil como en 07 (sin is_verified) ───────────────────

create or replace function protect_profile_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated'
     and pg_trigger_depth() = 1
     and new.id = auth.uid() then
    if tg_op = 'INSERT' then
      new.is_premium   := false;
      new.is_blocked   := false;
      new.block_reason := null;
      new.blocked_at   := null;
      new.blocked_by   := null;
    else
      new.is_premium   := old.is_premium;
      new.is_blocked   := old.is_blocked;
      new.block_reason := old.block_reason;
      new.blocked_at   := old.blocked_at;
      new.blocked_by   := old.blocked_by;
    end if;
  end if;
  return new;
end;
$$;


-- ─── 3. Sin vencimiento automático ───────────────────────────────────────────

select cron.unschedule(jobid) from cron.job where jobname = 'zapp-expire-certifications';
drop function if exists public.expire_certifications();
