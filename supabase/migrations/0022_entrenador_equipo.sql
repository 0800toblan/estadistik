-- Migración 0022: entrenador designado por equipo en la tabla teams.
alter table public.teams
  add column if not exists entrenador_nombre text;
