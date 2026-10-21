-- =============================================================================
-- ZAPP — Proteger Premium, bloqueo y suscripciones de cambios hechos por el
-- propio usuario desde la app
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- Se puede volver a ejecutar sin errores. Para revertir:
-- supabase/sql/07_proteccion_premium_rollback.sql
--
-- Por qué: la policy "profiles: actualizar propio" deja editar CUALQUIER
-- columna del propio perfil, y user_subscriptions no tiene policies de
-- escritura en el repo. Como is_premium ahora define la comisión (plata),
-- un usuario no puede tocar estos datos de su propia cuenta.
--
-- Qué NO se bloquea (la app nunca escribe estos campos desde el navegador):
--   · webhook y Edge Functions (service role)
--   · funciones SQL security definer (cancel_my_subscription, etc.)
--   · triggers que actualizan perfiles como efecto de otra acción
--   · tarea programada y SQL Editor / Table Editor (administración)
-- La condición current_user = 'authenticated' + pg_trigger_depth() = 1
-- identifica un pedido directo del usuario desde la API.
-- =============================================================================


-- ─── 1. PERFIL: Premium y bloqueo no se pueden autoasignar ───────────────────
-- En vez de dar error, se conservan los valores anteriores: así las pantallas
-- que guardan el perfil completo siguen funcionando.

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

drop trigger if exists trg_protect_profile_fields on profiles;
create trigger trg_protect_profile_fields
  before insert or update on profiles
  for each row execute function protect_profile_fields();


-- ─── 2. SUSCRIPCIÓN: el usuario no puede crear ni modificar la suya ──────────

create or replace function protect_user_subscriptions()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated'
     and pg_trigger_depth() = 1
     and coalesce(new.user_id, old.user_id) = auth.uid() then
    raise exception 'La suscripción solo se modifica con un pago confirmado o desde "Mi suscripción"';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_protect_user_subscriptions on user_subscriptions;
create trigger trg_protect_user_subscriptions
  before insert or update or delete on user_subscriptions
  for each row execute function protect_user_subscriptions();


-- ─── 3. VENCIMIENTO CADA 10 MINUTOS (antes cada hora) ────────────────────────
-- profiles.is_premium pasa a ser la única fuente de verdad de "es Premium"
-- (app y servidor), así que el flag tiene que apagarse rápido al vencer.
-- Con el mismo nombre, cron.schedule actualiza la tarea existente.

select cron.schedule(
  'zapp-expire-subscriptions',
  '*/10 * * * *',
  $$ select public.expire_subscriptions(); $$
);
