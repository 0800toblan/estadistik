-- 0005: RLS por rol.
-- Hasta ahora "organizadores escriben" dejaba que cualquier fila de organizers
-- (incluido un planillero) hiciera cualquier cosa. Acá se separan los permisos
-- para que la base valide lo mismo que la UI, no solo la UI.
--
-- Matriz (la misma que ya aplica la interfaz):
--   planillero          -> carga partidos, planilla y minuto a minuto.
--   organizador de liga -> además gestiona equipos, jugadores y partidos de SU liga.
--   admin               -> todo (se detecta por email, igual que isSuperAdmin en constants.js).
--
-- Aplicar después de 0004. Todo es idempotente.
--
-- Guard: en bases donde leagues.organizador_id quedó como text (la columna
-- existía antes de 0004 y "add column if not exists" no cambia el tipo), las
-- comparaciones con auth.uid() fallan con "operator does not exist: text = uuid".
-- En ese caso hay que aplicar 0010_fix_organizador_id_uuid.sql primero.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'leagues'
      and column_name = 'organizador_id'
      and data_type <> 'uuid'
  ) then
    raise exception 'Falta aplicar 0010_fix_organizador_id_uuid.sql antes de 0005_rls_por_rol.sql.';
  end if;
end $$;

-- Guard: is_organizer() se define en 0001. Si falta, aplicar 0011.
do $$
begin
  if to_regprocedure('public.is_organizer()') is null then
    raise exception 'Falta aplicar 0011_restaurar_is_organizer.sql antes de 0005_rls_por_rol.sql.';
  end if;
end $$;

-- ---------- helpers ----------

-- Admin: mismo email que ADMIN_EMAIL en src/lib/constants.js.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'toblanqui@outlook.com';
$$;

-- Gestión de liga. "rol" nulo se toma como organizador para no dejar afuera
-- a cuentas creadas antes de que existiera la columna.
create or replace function public.can_manage()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1 from public.organizers
    where user_id = auth.uid() and coalesce(rol, 'organizador') = 'organizador'
  );
$$;

-- ¿El usuario actual gestiona esta liga? Una liga sin organizador asignado
-- queda abierta a cualquier organizador (igual que isLigaOrganizer en App.jsx).
create or replace function public.can_manage_league(p_liga uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_manage() and exists (
    select 1 from public.leagues l
    where l.id = p_liga
      and (public.is_admin() or l.organizador_id is null or l.organizador_id = auth.uid())
  );
$$;

create or replace function public.can_manage_team(p_team uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_manage() and exists (
    select 1 from public.teams t
    join public.leagues l on l.id = t.liga_id
    where t.id = p_team
      and (public.is_admin() or l.organizador_id is null or l.organizador_id = auth.uid())
  );
$$;

-- ---------- leagues ----------
-- Lectura pública se mantiene. Crear y borrar ligas: solo admin.
-- Renombrar: admin o el organizador de esa liga (o de una sin asignar).
drop policy if exists "organizadores escriben" on public.leagues;
drop policy if exists "admin crea ligas" on public.leagues;
create policy "admin crea ligas" on public.leagues
  for insert to authenticated with check (public.is_admin());
drop policy if exists "gestion edita liga" on public.leagues;
create policy "gestion edita liga" on public.leagues
  for update to authenticated
  using (public.can_manage_league(id)) with check (public.can_manage_league(id));
drop policy if exists "admin borra ligas" on public.leagues;
create policy "admin borra ligas" on public.leagues
  for delete to authenticated using (public.is_admin());

-- ---------- teams ----------
drop policy if exists "organizadores escriben" on public.teams;
drop policy if exists "gestion crea equipos" on public.teams;
create policy "gestion crea equipos" on public.teams
  for insert to authenticated with check (public.can_manage_league(liga_id));
drop policy if exists "gestion edita equipos" on public.teams;
create policy "gestion edita equipos" on public.teams
  for update to authenticated
  using (public.can_manage_league(liga_id)) with check (public.can_manage_league(liga_id));
drop policy if exists "gestion borra equipos" on public.teams;
create policy "gestion borra equipos" on public.teams
  for delete to authenticated using (public.can_manage_league(liga_id));

-- ---------- players ----------
-- Agregar jugadores: cualquier usuario de organizers (la UI lo permite desde
-- la planilla). Editar y borrar: solo quien gestiona la liga del equipo.
drop policy if exists "organizadores escriben" on public.players;
drop policy if exists "planilla agrega jugadores" on public.players;
create policy "planilla agrega jugadores" on public.players
  for insert to authenticated with check (public.is_organizer());
drop policy if exists "gestion edita jugadores" on public.players;
create policy "gestion edita jugadores" on public.players
  for update to authenticated
  using (public.can_manage_team(equipo_id)) with check (public.can_manage_team(equipo_id));
drop policy if exists "gestion borra jugadores" on public.players;
create policy "gestion borra jugadores" on public.players
  for delete to authenticated using (public.can_manage_team(equipo_id));

-- ---------- matches ----------
-- Crear y editar (reloj, estado, planilla): cualquier usuario de organizers,
-- porque los planilleros no están atados a una liga y tienen que poder cargar
-- cualquier fecha. Borrar: solo quien gestiona la liga.
drop policy if exists "organizadores escriben" on public.matches;
drop policy if exists "planilla crea partidos" on public.matches;
create policy "planilla crea partidos" on public.matches
  for insert to authenticated with check (public.is_organizer());
drop policy if exists "planilla edita partidos" on public.matches;
create policy "planilla edita partidos" on public.matches
  for update to authenticated
  using (public.is_organizer()) with check (public.is_organizer());
drop policy if exists "gestion borra partidos" on public.matches;
create policy "gestion borra partidos" on public.matches
  for delete to authenticated using (public.can_manage_league(liga_id));

-- ---------- stats ----------
drop policy if exists "organizadores escriben" on public.stats;
drop policy if exists "planilla carga stats" on public.stats;
create policy "planilla carga stats" on public.stats
  for insert to authenticated with check (public.is_organizer());
drop policy if exists "planilla edita stats" on public.stats;
create policy "planilla edita stats" on public.stats
  for update to authenticated
  using (public.is_organizer()) with check (public.is_organizer());
drop policy if exists "planilla borra stats" on public.stats;
create policy "planilla borra stats" on public.stats
  for delete to authenticated using (public.is_organizer());

-- ---------- match_events ----------
-- 0004 le puso "organizadores escriben" (for all). Queda solo inserción:
-- el minuto a minuto no se edita ni se borra desde la app.
drop policy if exists "organizadores escriben" on public.match_events;
drop policy if exists "planilla registra eventos" on public.match_events;
create policy "planilla registra eventos" on public.match_events
  for insert to authenticated with check (public.is_organizer());

-- ---------- organizers ----------
-- Cada usuario sigue viendo su fila ("ver mi fila" de 0001). El admin ve y
-- administra todas: lo necesitan UsersAdminView y LeaguesView para asignar roles.
drop policy if exists "admin ve organizadores" on public.organizers;
create policy "admin ve organizadores" on public.organizers
  for select to authenticated using (public.is_admin());
drop policy if exists "admin crea organizadores" on public.organizers;
create policy "admin crea organizadores" on public.organizers
  for insert to authenticated with check (public.is_admin());
drop policy if exists "admin edita organizadores" on public.organizers;
create policy "admin edita organizadores" on public.organizers
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin borra organizadores" on public.organizers;
create policy "admin borra organizadores" on public.organizers
  for delete to authenticated using (public.is_admin());
