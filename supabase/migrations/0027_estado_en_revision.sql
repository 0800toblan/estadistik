-- 0027: Estado 'en_revision' al reabrir partidos finalizados y registro separado de ajustes.
-- Idempotente.

alter table public.matches drop constraint if exists matches_estado_check;
alter table public.matches
  add constraint matches_estado_check
  check (estado in ('pendiente', 'en_curso', 'en_revision', 'finalizado'));

alter table public.matches
  add column if not exists revision_cambios jsonb not null default '[]'::jsonb;
