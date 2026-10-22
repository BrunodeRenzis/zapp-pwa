-- =============================================================================
-- ZAPP — Acreditaciones: permisos, verificación protegida y vencimiento
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/09_acreditaciones_rollback.sql
--
-- Por qué:
--   · La policy "Los profesionales pueden actualizar sus certificaciones" deja
--     que el profesional edite CUALQUIER columna de sus acreditaciones, incluso
--     is_checked / is_active: desde la API podía aprobarse solo.
--   · Las dos policies de INSERT dejan cargar una acreditación ya aprobada.
--   · profiles.is_verified no estaba protegido (07 protege is_premium y el
--     bloqueo): un profesional podía marcarse verificado.
--   · Al vencer una acreditación nadie actualizaba is_expired ni la
--     verificación del perfil, así que seguía apareciendo en Buscar.
--
-- Qué NO cambia:
--   · Las policies de administradores (backoffice): siguen igual.
--   · Ver las propias acreditaciones y las aprobadas de otros profesionales.
-- =============================================================================


-- ─── 1. CERTIFICACIONES: el profesional carga, el backoffice aprueba ─────────

-- La app nunca edita una acreditación desde el navegador: si hay que corregir
-- algo, el profesional sube una nueva. Aprobar, rechazar o vencer: solo el
-- backoffice (sus policies de UPDATE siguen) o la tarea programada de abajo.
drop policy if exists "Los profesionales pueden actualizar sus certificaciones" on certifications;

-- Había dos policies de INSERT iguales: queda una, que solo deja cargarla para
-- uno mismo y como pendiente de revisión (sin aprobar ni vencida).
drop policy if exists "Los profesionales pueden subir certificaciones" on certifications;
drop policy if exists "El profesional puede crear sus certificaciones" on certifications;
create policy "El profesional puede crear sus certificaciones"
  on certifications for insert
  to authenticated
  with check (
    auth.uid() = professional_id
    and coalesce(is_checked, false) = false
    and coalesce(is_expired, false) = false
  );


-- ─── 2. PERFIL: la verificación tampoco se puede autoasignar ─────────────────
-- Misma función que en 07_proteccion_premium.sql, sumando is_verified. Como
-- allí, no da error: conserva el valor anterior. El backoffice (otro usuario o
-- service role), la tarea programada y el SQL Editor sí pueden cambiarla.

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
      new.is_verified  := null;
    else
      new.is_premium   := old.is_premium;
      new.is_blocked   := old.is_blocked;
      new.block_reason := old.block_reason;
      new.blocked_at   := old.blocked_at;
      new.blocked_by   := old.blocked_by;
      new.is_verified  := old.is_verified;
    end if;
  end if;
  return new;
end;
$$;

-- (el trigger trg_protect_profile_fields de 07 ya usa esta función)


-- ─── 3. VENCIMIENTO DE ACREDITACIONES (todos los días a las 00:05 ART) ────────
-- · Marca is_expired en las acreditaciones vencidas (valen hasta el último día
--   inclusive, en hora de Argentina).
-- · El profesional que estaba verificado y ya no tiene ninguna acreditación
--   aprobada vigente vuelve a "pendiente de verificación" (is_verified = null):
--   sale de Buscar hasta que suba la renovada y el backoffice la apruebe (el
--   backoffice tiene que volver a poner is_verified = true al aprobarla).
--   Se usa null y no false porque false en la app significa "rechazado".
-- · No toca a quien fue verificado sin acreditaciones aprobadas (a mano).

create or replace function public.expire_certifications()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  update certifications
     set is_expired = true
   where expiration_date is not null
     and expiration_date < today
     and is_expired is distinct from true;

  update profiles p
     set is_verified = null
   where p.is_verified = true
     and exists (
       select 1 from certifications c
        where c.professional_id = p.id
          and c.is_checked = true and c.is_active = true
     )
     and not exists (
       select 1 from certifications c
        where c.professional_id = p.id
          and c.is_checked = true and c.is_active = true
          and coalesce(c.is_expired, false) = false
     );
end;
$$;

-- Nadie la puede llamar desde la app: solo la tarea programada y el SQL Editor
revoke all on function public.expire_certifications() from public, anon, authenticated;

-- pg_cron usa UTC: 03:05 UTC = 00:05 en Argentina. Con el mismo nombre,
-- cron.schedule actualiza la tarea si ya existe.
select cron.schedule(
  'zapp-expire-certifications',
  '5 3 * * *',
  $$ select public.expire_certifications(); $$
);

-- Ponerse al día ahora con las que ya vencieron
select public.expire_certifications();
