create table if not exists favorite_professionals (
  client_id        uuid not null references profiles(id) on delete cascade,
  professional_id  uuid not null references profiles(id) on delete cascade,
  created_at       timestamptz not null default now(),
  primary key (client_id, professional_id),
  check (client_id <> professional_id)
);

create index if not exists favorite_professionals_pro_idx on favorite_professionals (professional_id);

alter table favorite_professionals enable row level security;

drop policy if exists "favorites: leer propios" on favorite_professionals;
create policy "favorites: leer propios"
  on favorite_professionals for select to authenticated
  using (auth.uid() = client_id);

drop policy if exists "favorites: agregar propios" on favorite_professionals;
create policy "favorites: agregar propios"
  on favorite_professionals for insert to authenticated
  with check (
    auth.uid() = client_id
    and exists (select 1 from profiles where id = auth.uid() and role = 'client')
    and exists (select 1 from profiles where id = professional_id and role = 'professional')
  );

drop policy if exists "favorites: quitar propios" on favorite_professionals;
create policy "favorites: quitar propios"
  on favorite_professionals for delete to authenticated
  using (auth.uid() = client_id);
