-- =============================================================================
-- ZAPP — Un DNI por cuenta
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/20_dni_unico_rollback.sql
--
-- Por qué:
--   · Se podían crear varias cuentas con el mismo DNI.
--   · La app recién se enteraba al final del registro, cuando la cuenta de
--     acceso ya estaba creada.
--
-- Qué hace:
--   · dni_exists(p_dni): la usa el registro en el primer paso (igual que
--     email_exists) para avisar antes de seguir. Solo responde sí o no.
--   · Un trigger en profiles rechaza un perfil nuevo, o un cambio de DNI, si
--     ese DNI ya está en otra cuenta. Es la red de seguridad: frena aunque se
--     saltee la app.
--
-- Qué NO cambia:
--   · Las cuentas que ya existen. Si hoy hay DNIs repetidos (por ejemplo,
--     cuentas de prueba), siguen funcionando y se pueden editar; solo no se
--     puede crear otra más con ese DNI. Para verlos, la consulta del final.
--   · Los perfiles sin DNI.
-- =============================================================================


-- ─── 1. ¿Ya hay una cuenta con este DNI? (para el registro) ──────────────────
create or replace function public.dni_exists(p_dni text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles
     where dni = nullif(regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'), '')
  );
$$;

-- El registro la llama antes de iniciar sesión (anon)
revoke all on function public.dni_exists(text) from public;
grant execute on function public.dni_exists(text) to anon, authenticated;


-- ─── 2. No dejar crear otra cuenta con el mismo DNI ──────────────────────────
create or replace function public.prevent_duplicate_dni()
returns trigger
language plpgsql
security definer           -- ve todos los perfiles, no solo los que deja leer RLS
set search_path = public
as $$
declare
  v_dni text := nullif(trim(new.dni), '');
begin
  -- Sin DNI, o una edición que no lo cambia (así las cuentas con DNI repetido de antes se pueden editar)
  if v_dni is null or (tg_op = 'UPDATE' and new.dni is not distinct from old.dni) then
    return new;
  end if;
  -- Dos registros con el mismo DNI al mismo tiempo: el segundo espera al primero
  perform pg_advisory_xact_lock(hashtext('zapp_profiles_dni:' || v_dni));
  if exists (select 1 from profiles where dni = v_dni and id <> new.id) then
    -- El texto lo muestra la app tal cual
    raise exception 'Ya existe una cuenta con ese DNI.' using errcode = '23505';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_duplicate_dni on profiles;
create trigger trg_prevent_duplicate_dni
  before insert or update of dni on profiles
  for each row
  when (new.dni is not null)
  execute function public.prevent_duplicate_dni();


-- ─── Para revisar después de correrlo (opcional) ─────────────────────────────
-- DNIs que hoy están en más de una cuenta:
--
-- select dni, count(*) as cuentas, string_agg(coalesce(email, id::text), ', ') as quienes
--   from profiles
--  where nullif(trim(dni), '') is not null
--  group by dni
-- having count(*) > 1
--  order by cuentas desc;
