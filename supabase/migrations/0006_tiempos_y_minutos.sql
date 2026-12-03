-- 0006: reloj por tiempos (1er y 2do tiempo de 25 minutos netos) y minutos
-- (tiempos muertos) por equipo.
--
-- El reloj sigue siendo acumulado en matches.reloj_segundos: el tiempo actual
-- se obtiene restando matches.periodo_base_segundos. Así el minuto a minuto
-- conserva un orden global y cada tiempo se puede mostrar por separado.
--
-- Idempotente: se puede aplicar sobre la base productiva sin perder datos.

-- ---------- partidos ----------

alter table public.matches add column if not exists periodo integer;
alter table public.matches add column if not exists periodo_estado text;
alter table public.matches add column if not exists periodo_base_segundos integer;

-- Partidos existentes: se infiere un estado coherente solo la primera vez.
update public.matches
set periodo = coalesce(periodo, 1),
    periodo_base_segundos = coalesce(periodo_base_segundos, 0),
    periodo_estado = coalesce(
      periodo_estado,
      case estado
        when 'finalizado' then 'finalizado'
        when 'en_curso' then 'en_curso'
        else 'pendiente'
      end
    )
where periodo is null
   or periodo_estado is null
   or periodo_base_segundos is null;

alter table public.matches alter column periodo set default 1;
alter table public.matches alter column periodo set not null;
alter table public.matches drop constraint if exists matches_periodo_check;
alter table public.matches
  add constraint matches_periodo_check check (periodo in (1, 2));

alter table public.matches alter column periodo_estado set default 'pendiente';
alter table public.matches alter column periodo_estado set not null;
alter table public.matches drop constraint if exists matches_periodo_estado_check;
alter table public.matches
  add constraint matches_periodo_estado_check
  check (periodo_estado in ('pendiente', 'en_curso', 'finalizado'));

alter table public.matches alter column periodo_base_segundos set default 0;
alter table public.matches alter column periodo_base_segundos set not null;

-- ---------- minuto a minuto ----------

alter table public.match_events add column if not exists periodo integer;
alter table public.match_events add column if not exists segundo_periodo integer;

-- Eventos viejos: se infiere el tiempo a partir del reloj acumulado.
-- Los partidos nuevos guardan segundo_periodo explícito, así que este update
-- solo toca filas que todavía no lo tienen.
update public.match_events
set periodo = coalesce(periodo, case when segundo_neto >= 1500 then 2 else 1 end),
    segundo_periodo = coalesce(
      segundo_periodo,
      case when segundo_neto >= 1500 then segundo_neto - 1500 else segundo_neto end
    )
where periodo is null
   or segundo_periodo is null;

alter table public.match_events alter column periodo set default 1;
alter table public.match_events alter column periodo set not null;
alter table public.match_events drop constraint if exists match_events_periodo_check;
alter table public.match_events
  add constraint match_events_periodo_check check (periodo in (1, 2));

alter table public.match_events alter column segundo_periodo set default 0;
alter table public.match_events alter column segundo_periodo set not null;
alter table public.match_events drop constraint if exists match_events_segundo_periodo_check;
alter table public.match_events
  add constraint match_events_segundo_periodo_check check (segundo_periodo >= 0);

-- Consulta de minutos por partido, equipo y tiempo.
create index if not exists match_events_minutos_idx
  on public.match_events (partido_id, tipo, equipo_id, periodo);
