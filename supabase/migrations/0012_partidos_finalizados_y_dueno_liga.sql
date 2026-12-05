-- 0012: cierra dos huecos de RLS (feat-014).
--
-- 1) Partidos finalizados. Las políticas de 0005 dejan que cualquier usuario de
--    organizers edite matches, stats y match_events sin mirar el estado: un
--    planillero podía tocar un partido ya cerrado. Ahora:
--      - partido NO finalizado -> cualquier is_organizer() (la planilla).
--      - partido finalizado    -> solo quien gestiona su liga (organizador o admin).
--    Es el mismo criterio que ya aplica la UI para reabrir un partido.
--
-- 2) Dueño de liga. La política de UPDATE de leagues deja que un organizador
--    cambie organizador_id (incluso tomar una liga sin asignar). Un trigger
--    impide el cambio salvo al admin. El SQL Editor y service_role no se ven
--    afectados (no hay JWT de usuario).
--
-- Requiere 0005 y 0009. Idempotente.

do $$
begin
  if to_regprocedure('public.is_admin()') is null
     or to_regprocedure('public.can_manage_league(uuid)') is null then
    raise exception 'Falta aplicar 0005_rls_por_rol.sql y 0009_admin_acceso_total.sql antes de 0012.';
  end if;
end $$;

-- ¿Se puede editar este partido? No finalizado siempre; finalizado solo para
-- quien gestiona su liga. Security definer para no recursar en la RLS de matches.
create or replace function public.can_edit_match(p_match uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.matches m
    where m.id = p_match
      and (m.estado <> 'finalizado' or public.can_manage_league(m.liga_id))
  );
$$;

-- ---------- matches ----------
drop policy if exists "planilla edita partidos" on public.matches;
create policy "planilla edita partidos" on public.matches
  for update to authenticated
  using (public.is_organizer() and public.can_edit_match(id))
  with check (public.is_organizer());

-- ---------- stats ----------
drop policy if exists "planilla carga stats" on public.stats;
create policy "planilla carga stats" on public.stats
  for insert to authenticated
  with check (public.is_organizer() and public.can_edit_match(partido_id));

drop policy if exists "planilla edita stats" on public.stats;
create policy "planilla edita stats" on public.stats
  for update to authenticated
  using (public.is_organizer() and public.can_edit_match(partido_id))
  with check (public.is_organizer() and public.can_edit_match(partido_id));

drop policy if exists "planilla borra stats" on public.stats;
create policy "planilla borra stats" on public.stats
  for delete to authenticated
  using (public.is_organizer() and public.can_edit_match(partido_id));

-- ---------- match_events ----------
drop policy if exists "planilla registra eventos" on public.match_events;
create policy "planilla registra eventos" on public.match_events
  for insert to authenticated
  with check (public.is_organizer() and public.can_edit_match(partido_id));

-- ---------- dueño de liga ----------
create or replace function public.protect_league_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.organizador_id is distinct from old.organizador_id
     and not public.is_admin()
     and coalesce(auth.jwt() ->> 'role', '') not in ('', 'service_role') then
    raise exception 'Solo el admin puede cambiar el organizador de una liga.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_league_owner on public.leagues;
create trigger protect_league_owner
  before update of organizador_id on public.leagues
  for each row execute function public.protect_league_owner();
