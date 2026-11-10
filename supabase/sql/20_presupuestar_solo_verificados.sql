-- =============================================================================
-- ZAPP — Solo presupuesta el profesional verificado
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/20_presupuestar_solo_verificados_rollback.sql
--
-- Por qué:
--   · Al crear la cuenta el profesional ya podía mandar presupuestos (también a
--     las solicitudes directas), antes de que el backoffice revisara su perfil.
--   · La app ya no muestra "Enviar presupuesto" a quien no está verificado; esto
--     lo controla también en la base, por si se manda desde la API.
--
-- Qué hace:
--   · Un presupuesto nuevo solo se guarda si el profesional tiene
--     profiles.is_verified = true (lo pone el backoffice en Validación de perfil).
--     Sin revisar (null), rechazado (false) o con todas sus acreditaciones
--     vencidas (la tarea de 09 lo pasa a null): no puede presupuestar.
--
-- Qué NO cambia:
--   · Los presupuestos que ya existen ni los trabajos en curso: siguen igual,
--     aunque el profesional deje de estar verificado.
--   · Editar o retirar un presupuesto, ni lo que hace el cliente (aceptar o
--     rechazar).
--   · El backoffice, el service role y el SQL Editor (no pasan por el control).
-- =============================================================================


create or replace function public.require_verified_to_quote()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Solo desde la app (usuario con sesión). Sin security definer a propósito:
  -- así current_user es el de quien inserta, y el profesional lee su propio perfil.
  if current_user = 'authenticated'
     and not exists (
       select 1 from profiles p
        where p.id = new.professional_id
          and p.is_verified = true
     ) then
    -- El texto lo muestra la app tal cual
    raise exception 'Tu perfil todavía no está verificado: vas a poder presupuestar cuando el equipo de Zapp lo apruebe.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_require_verified_to_quote on job_quotes;
create trigger trg_require_verified_to_quote
  before insert on job_quotes
  for each row execute function public.require_verified_to_quote();


-- ─── Para revisar después de correrlo (opcional) ─────────────────────────────
-- Profesionales que hoy NO podrían presupuestar (sin verificar o rechazados):
--
-- select id, full_name, email, is_verified
--   from profiles
--  where role = 'professional' and is_verified is distinct from true
--  order by created_at desc;
