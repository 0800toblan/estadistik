-- 0028: RPC para que un equipo con sesión QR (`firmas_local` / `firmas_visitante`)
-- confirme que las firmas de sus jugadores están bien y dé de baja automáticamente su propio QR.
-- Idempotente.

create or replace function public.confirm_and_revoke_team_qr()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token_id uuid := public.qr_token_id();
  v_match_id uuid := public.qr_match_id();
  v_scope text := public.qr_scope();
  v_now timestamptz := now();
  v_updated_id uuid;
begin
  if v_token_id is null or v_match_id is null then
    raise exception 'No hay una sesión QR activa.';
  end if;

  if v_scope not in ('firmas_local', 'firmas_visitante') then
    raise exception 'Este acceso QR no corresponde a firmas de equipo.';
  end if;

  if not public.is_qr_active(v_match_id) then
    raise exception 'Este acceso QR ya fue dado de baja o venció.';
  end if;

  update public.match_access_tokens
  set revoked_at = v_now
  where id = v_token_id
    and match_id = v_match_id
    and scope = v_scope
    and revoked_at is null
  returning id into v_updated_id;

  if v_updated_id is null then
    raise exception 'El QR ya había sido dado de baja.';
  end if;

  return jsonb_build_object(
    'ok', true,
    'token_id', v_updated_id,
    'scope', v_scope,
    'revoked_at', v_now
  );
end;
$$;

revoke all on function public.confirm_and_revoke_team_qr() from public;
grant execute on function public.confirm_and_revoke_team_qr() to authenticated;
