-- 0024: Hardening adicional para accesos QR (sin afectar logins ni flujos existentes).
-- 1) Solo admin u organizador de la liga del partido puede crear/ver/revocar QRs en match_access_tokens.
-- 2) Un usuario autenticado por QR no puede alterar fixture/equipos ni finalizar el partido desde UPDATE directo.
-- Idempotente.

drop policy if exists "organizadores gestionan qr de partidos" on public.match_access_tokens;
create policy "organizadores gestionan qr de partidos"
  on public.match_access_tokens for all to authenticated
  using (
    exists (
      select 1
      from public.matches m
      where m.id = match_id
        and public.can_manage_league(m.liga_id)
    )
  )
  with check (
    exists (
      select 1
      from public.matches m
      where m.id = match_id
        and public.can_manage_league(m.liga_id)
    )
  );

create or replace function public.protect_qr_match_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Organizadores reales, SQL Editor y service_role mantienen control total.
  if public.is_organizer()
     or coalesce(auth.jwt() ->> 'role', '') in ('', 'service_role') then
    return new;
  end if;

  -- Las sesiones QR solo pueden actualizar datos operativos en vivo (timer via RPC, cambios, planillero).
  if public.qr_match_id() is not null then
    if new.liga_id is distinct from old.liga_id
       or new.equipo_a_id is distinct from old.equipo_a_id
       or new.equipo_b_id is distinct from old.equipo_b_id
       or new.fecha is distinct from old.fecha
       or new.hora is distinct from old.hora
       or new.lugar is distinct from old.lugar
       or new.ronda is distinct from old.ronda
       or new.fase is distinct from old.fase
       or new.zona is distinct from old.zona
       or new.etapa is distinct from old.etapa
       or new.estado = 'finalizado' then
      raise exception 'Una sesión QR no puede modificar el fixture ni finalizar el partido.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_qr_match_fields on public.matches;
create trigger protect_qr_match_fields
  before update on public.matches
  for each row execute function public.protect_qr_match_fields();
