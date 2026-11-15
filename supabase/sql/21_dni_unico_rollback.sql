drop trigger if exists trg_prevent_duplicate_dni on profiles;
drop function if exists public.prevent_duplicate_dni();
drop function if exists public.dni_exists(text);
