-- Migración 0021: catálogo reutilizable de entrenadores, árbitros y planilleros.
-- Permite seleccionarlos rápido en planilla o dar de alta nuevos.

create table if not exists public.match_officials_catalog (
  id uuid primary key default gen_random_uuid(),
  rol text not null check (rol in ('entrenador', 'arbitro', 'planillero')),
  nombre text not null check (length(trim(nombre)) > 0),
  created_at timestamptz not null default now(),
  unique (rol, nombre)
);

create index if not exists match_officials_catalog_rol_idx
  on public.match_officials_catalog (rol, nombre);

alter table public.match_officials_catalog enable row level security;

drop policy if exists "lectura publica catalogo autoridades" on public.match_officials_catalog;
create policy "lectura publica catalogo autoridades"
  on public.match_officials_catalog for select using (true);

drop policy if exists "organizadores escriben catalogo autoridades" on public.match_officials_catalog;
create policy "organizadores escriben catalogo autoridades"
  on public.match_officials_catalog for all to authenticated
  using (public.is_organizer())
  with check (public.is_organizer());
