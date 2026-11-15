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
