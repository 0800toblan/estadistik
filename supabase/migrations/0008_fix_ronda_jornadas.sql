-- 0008: corrige la jornada (ronda) de los partidos de liga.
--
-- La 0007 deducía la jornada con dense_rank() sobre (fecha, hora), así que
-- cada partido con horario distinto quedó en una jornada propia (30 jornadas
-- de 1 partido en vez de 10 de 3). La jornada se define por fecha: en un
-- fixture de ida y vuelta cada fecha es una jornada y ese día se juegan
-- varios partidos en distintos horarios.
--
-- Idempotente: se puede volver a correr sin perder datos. Solo renumera los
-- partidos de liga; los de copa conservan su ronda.

with orden as (
  select id,
         dense_rank() over (
           partition by liga_id
           order by fecha nulls last
         ) as r
  from public.matches
  where fase = 'liga'
)
update public.matches m
set ronda = o.r
from orden o
where m.id = o.id
  and m.ronda is distinct from o.r;
