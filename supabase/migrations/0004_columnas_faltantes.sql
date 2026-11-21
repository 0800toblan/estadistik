-- 0004: completa el esquema que la app ya usa y el repo no creaba.
-- Todo es idempotente: se puede aplicar sobre la base productiva (donde estas
-- columnas y la tabla ya existen) sin perder datos ni romper nada.

-- 1) Liga -> organizador responsable (la UI ya filtra por esto).
alter table public.leagues
  add column if not exists organizador_id uuid references auth.users(id) on delete set null;
create index if not exists leagues_organizador_id_idx on public.leagues (organizador_id);

-- 2) Sexo del jugador: hace falta para el cupo de 2 por sexo en cancha.
alter table public.players add column if not exists sexo text;
alter table public.players drop constraint if exists players_sexo_check;
alter table public.players
  add constraint players_sexo_check check (sexo is null or sexo in ('varon', 'mujer'));

-- 3) Partidos: estado "pendiente", cambios y reloj neto.
-- 0001 solo permitía 'en_curso' y 'finalizado'.
alter table public.matches drop constraint if exists matches_estado_check;
alter table public.matches
  add constraint matches_estado_check check (estado in ('pendiente', 'en_curso', 'finalizado'));
alter table public.matches alter column estado set default 'pendiente';

alter table public.matches add column if not exists cambios_a integer not null default 0;
alter table public.matches add column if not exists cambios_b integer not null default 0;
alter table public.matches add column if not exists hora_inicio_real text;
alter table public.matches add column if not exists reloj_segundos integer not null default 0;
alter table public.matches add column if not exists reloj_corriendo boolean not null default false;
alter table public.matches add column if not exists reloj_actualizado_en timestamptz;

-- 4) Planilla: estado en cancha, zona y métricas extra.
alter table public.stats add column if not exists en_cancha boolean not null default false;
alter table public.stats add column if not exists zona text;
alter table public.stats drop constraint if exists stats_zona_check;
alter table public.stats
  add constraint stats_zona_check check (zona is null or zona in ('ataque', 'defensa'));
alter table public.stats add column if not exists free_pass integer not null default 0;
alter table public.stats add column if not exists penales integer not null default 0;
alter table public.stats add column if not exists amarillas integer not null default 0;
alter table public.stats add column if not exists rojas integer not null default 0;

-- 5) Rol del organizador ('organizador' | 'planillero').
-- No se toca ninguna fila existente: si alguna quedó con rol nulo, el
-- super-admin la asigna desde la vista Usuarios.
alter table public.organizers add column if not exists rol text not null default 'organizador';

-- 6) Minuto a minuto del partido (se escribe directo, fuera de commit()).
create table if not exists public.match_events (
  id uuid primary key default gen_random_uuid(),
  partido_id uuid not null references public.matches(id) on delete cascade,
  jugador_id uuid references public.players(id) on delete set null,
  equipo_id uuid references public.teams(id) on delete set null,
  tipo text not null,
  detalle text not null,
  segundo_neto integer not null default 0,
  creado_en timestamptz not null default now()
);
create index if not exists match_events_partido_segundo_idx
  on public.match_events (partido_id, segundo_neto desc, creado_en desc);

-- Mismas políticas que el resto de las tablas: lectura pública, escritura
-- solo para usuarios listados en organizers.
alter table public.match_events enable row level security;
drop policy if exists "lectura publica" on public.match_events;
create policy "lectura publica" on public.match_events for select using (true);
drop policy if exists "organizadores escriben" on public.match_events;
create policy "organizadores escriben" on public.match_events
  for all to authenticated using (public.is_organizer()) with check (public.is_organizer());
