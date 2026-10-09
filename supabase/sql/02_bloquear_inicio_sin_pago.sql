-- =============================================================================
-- ZAPP — Impedir que un trabajo arranque sin pago confirmado
--
-- ⚠️ EJECUTAR SOLO DESPUÉS DE MERGEAR rama-axel A master.
-- En master el pago todavía es simulado y pasa el trabajo a in_progress desde
-- el frontend: si se ejecuta antes, ese flujo deja de funcionar para el equipo.
--
-- Con esto, solo el webhook (service role) puede iniciar un trabajo, después
-- de confirmar el pago con MercadoPago. Los usuarios (rol authenticated) no.
-- =============================================================================

create or replace function enforce_paid_job_start()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'in_progress'
     and old.status is distinct from 'in_progress'
     and auth.role() = 'authenticated' then
    raise exception 'El trabajo solo se inicia cuando se confirma el pago';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_paid_job_start on jobs;
create trigger trg_enforce_paid_job_start
  before update of status on jobs
  for each row execute function enforce_paid_job_start();
