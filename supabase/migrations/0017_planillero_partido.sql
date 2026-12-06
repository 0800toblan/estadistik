-- Nombre y apellido del planillero responsable en cada partido.
alter table public.matches
  add column if not exists planillero_nombre text;
