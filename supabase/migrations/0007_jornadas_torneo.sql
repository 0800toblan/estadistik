-- 0007: jornadas del torneo.
--
-- Hasta ahora la app calculaba las jornadas en memoria (FixtureGeneratorView)
-- pero no guardaba ronda/fase/zona/etapa en matches. Al recargar, todos los
-- partidos quedaban en la Jornada 01 y el calendario de Copa no podía agrupar.
--
-- Idempotente: se puede aplicar sobre la base productiva sin perder datos.

-- ---------- partidos ----------

alter table public.matches add column if not exists ronda integer;
alter table public.matches add column if not exists fase text;
alter table public.matches add column if not exists zona text;
alter table public.matches add column if not exists etapa text;

-- Partidos viejos sin fase: son de la liga regular.
update public.matches
set fase = coalesce(fase, 'liga')
where fase is null;

-- Jornada inferida por fecha (y hora) dentro de cada liga, solo para los
-- partidos que todavía no tienen ronda. En un fixture de ida y vuelta cada
-- fecha distinta es una jornada.
with orden as (
  select id,
         dense_rank() over (
           partition by liga_id
           order by fecha nulls last, hora nulls last
         ) as r
  from public.matches
  where fase = 'liga'
)
update public.matches m
set ronda = o.r
from orden o
where m.id = o.id
  and m.ronda is null;

alter table public.matches alter column fase set default 'liga';
alter table public.matches alter column fase set not null;

alter table public.matches drop constraint if exists matches_fase_check;
alter table public.matches
  add constraint matches_fase_check check (fase in ('liga', 'copa'));

alter table public.matches drop constraint if exists matches_ronda_check;
alter table public.matches
  add constraint matches_ronda_check check (ronda is null or ronda >= 1);

create index if not exists matches_liga_fase_ronda_idx
  on public.matches (liga_id, fase, ronda);
