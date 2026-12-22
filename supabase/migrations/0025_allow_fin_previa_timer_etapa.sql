-- 0025: Permite valores 'FIN' y 'PREVIA' en matches.timer_etapa (usados al finalizar o volver a pendiente)
-- y timer_duracion_seg >= 0 para evitar rechazos al resetear un partido.
-- Idempotente.

alter table public.matches drop constraint if exists matches_timer_etapa_check;
alter table public.matches
  add constraint matches_timer_etapa_check
  check (timer_etapa in ('WARMUP', 'FIRST_HALF', 'HALFTIME', 'SECOND_HALF', 'FIN', 'PREVIA'));

alter table public.matches drop constraint if exists matches_timer_duracion_check;
alter table public.matches
  add constraint matches_timer_duracion_check
  check (timer_duracion_seg >= 0);
