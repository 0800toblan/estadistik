-- Migración 0020: tablas de planilla de firmas y ausentes por partido (compartida con korfball-planillas)

create table if not exists public.match_roster (
  id uuid primary key default gen_random_uuid(),
  partido_id uuid not null references public.matches(id) on delete cascade,
  equipo_id uuid not null references public.teams(id) on delete cascade,
  jugador_id uuid not null references public.players(id) on delete cascade,
  dorsal integer,
  no_juega boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (partido_id, jugador_id)
);

create index if not exists match_roster_partido_idx on public.match_roster (partido_id);
create index if not exists match_roster_equipo_idx on public.match_roster (equipo_id);

create table if not exists public.match_signatures (
  id uuid primary key default gen_random_uuid(),
  partido_id uuid not null references public.matches(id) on delete cascade,
  rol text not null check (rol in (
    'jugador',
    'entrenador_a',
    'entrenador_b',
    'arbitro_1',
    'arbitro_2',
    'planillero'
  )),
  equipo_id uuid references public.teams(id) on delete set null,
  jugador_id uuid references public.players(id) on delete cascade,
  nombre_firmante text not null check (length(trim(nombre_firmante)) > 0),
  dorsal integer,
  firma_data_url text,
  firmado_en timestamptz,
  habilitado_re_firma boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists match_signatures_jugador_uniq
  on public.match_signatures (partido_id, jugador_id)
  where jugador_id is not null;

create unique index if not exists match_signatures_oficial_uniq
  on public.match_signatures (partido_id, rol)
  where rol <> 'jugador';

create index if not exists match_signatures_partido_idx
  on public.match_signatures (partido_id);

alter table public.match_roster enable row level security;
alter table public.match_signatures enable row level security;

drop policy if exists "lectura publica roster" on public.match_roster;
create policy "lectura publica roster"
  on public.match_roster for select using (true);

drop policy if exists "organizadores escriben roster" on public.match_roster;
create policy "organizadores escriben roster"
  on public.match_roster for all to authenticated
  using (public.is_organizer())
  with check (public.is_organizer());

drop policy if exists "lectura publica firmas" on public.match_signatures;
create policy "lectura publica firmas"
  on public.match_signatures for select using (true);

drop policy if exists "organizadores escriben firmas" on public.match_signatures;
create policy "organizadores escriben firmas"
  on public.match_signatures for all to authenticated
  using (public.is_organizer())
  with check (public.is_organizer());
