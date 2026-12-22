-- 0026: QRs por equipo para firma digital de jugadores (`firmas_local` y `firmas_visitante`).
-- Generados exclusivamente por organizador o admin.
-- Idempotente.

alter table public.match_access_tokens
  drop constraint if exists match_access_tokens_scope_check;

alter table public.match_access_tokens
  add constraint match_access_tokens_scope_check
  check (scope in ('full', 'mesa', 'local', 'visitante', 'reloj', 'firmas_local', 'firmas_visitante'));

alter table public.match_access_tokens
  drop constraint if exists match_access_tokens_mode_check;

alter table public.match_access_tokens
  add constraint match_access_tokens_mode_check
  check (mode in ('1', '2', '3', 'firmas'));

create or replace function public.can_sign_team_qr(p_match uuid, p_team uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_match is not null
    and p_team is not null
    and public.is_qr_active(p_match)
    and exists (
      select 1
      from public.matches m
      where m.id = p_match
        and m.estado <> 'finalizado'
        and (
          (public.qr_scope() = 'firmas_local' and p_team = m.equipo_a_id)
          or (public.qr_scope() = 'firmas_visitante' and p_team = m.equipo_b_id)
        )
    );
$$;

drop policy if exists "organizadores escriben roster" on public.match_roster;
create policy "organizadores escriben roster"
  on public.match_roster for all to authenticated
  using (
    public.is_organizer()
    or public.can_edit_match_scope(partido_id, equipo_id, false)
  )
  with check (
    public.is_organizer()
    or public.can_edit_match_scope(partido_id, equipo_id, false)
  );

drop policy if exists "organizadores escriben firmas" on public.match_signatures;
create policy "organizadores escriben firmas"
  on public.match_signatures for all to authenticated
  using (
    public.is_organizer()
    or public.can_edit_match_scope(partido_id, null, false)
    or (public.can_sign_team_qr(partido_id, equipo_id) and rol = 'jugador')
  )
  with check (
    public.is_organizer()
    or public.can_edit_match_scope(partido_id, null, false)
    or (public.can_sign_team_qr(partido_id, equipo_id) and rol = 'jugador')
  );

drop policy if exists "qr agrega jugadores de su equipo" on public.players;
create policy "qr agrega jugadores de su equipo"
  on public.players for insert to authenticated
  with check (
    public.is_organizer()
    or (
      public.qr_match_id() is not null
      and public.qr_scope() in ('full', 'mesa', 'local', 'visitante')
      and public.can_edit_match_scope(public.qr_match_id(), equipo_id, false)
    )
  );
