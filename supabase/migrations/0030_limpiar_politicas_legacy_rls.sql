-- 0030: Eliminar políticas RLS legacy en producción que puenteaban las reglas por rol (0005/0012).
-- En PostgreSQL las políticas permisivas se combinan con OR; las viejas "Escritura solo staff - *"
-- permitían FOR ALL a cualquier fila de public.organizers (incluidos planilleros) sobre
-- leagues, teams, players, matches y stats. También se limpian políticas de lectura duplicadas.
-- Idempotente.

drop policy if exists "Escritura solo staff - leagues" on public.leagues;
drop policy if exists "Escritura solo staff - teams" on public.teams;
drop policy if exists "Escritura solo staff - players" on public.players;
drop policy if exists "Escritura solo staff - matches" on public.matches;
drop policy if exists "Escritura solo staff - stats" on public.stats;

drop policy if exists "Lectura solo usuarios autenticados - leagues" on public.leagues;
drop policy if exists "Lectura solo usuarios autenticados - teams" on public.teams;
drop policy if exists "Lectura solo usuarios autenticados - players" on public.players;
drop policy if exists "Lectura solo usuarios autenticados - matches" on public.matches;
drop policy if exists "Lectura solo usuarios autenticados - stats" on public.stats;

drop policy if exists "Leer propio rol" on public.organizers;
