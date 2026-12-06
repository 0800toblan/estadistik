-- 0016: RPC para que solo organizador de la liga o admin puedan reestablecer
-- las estadísticas, eventos y reloj de un partido (el planillero no tiene permiso).

create or replace function public.reset_match_stats(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_updated public.matches%rowtype;
  v_actor text;
begin
  if auth.uid() is null then
    raise exception 'No tenés permisos para reestablecer estadísticas.'
      using errcode = '42501';
  end if;

  select *
  into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'Partido no encontrado.' using errcode = 'P0002';
  end if;

  if not public.can_manage_league(v_match.liga_id) then
    raise exception 'Solo el organizador de la liga o el administrador pueden reestablecer las estadísticas.'
      using errcode = '42501';
  end if;

  v_actor := coalesce(auth.jwt() ->> 'email', auth.uid()::text);

  delete from public.stats where partido_id = p_match_id;
  delete from public.match_events where partido_id = p_match_id;

  update public.matches
  set
    estado = 'pendiente',
    resultado_equipo_a = 0,
    resultado_equipo_b = 0,
    cambios_a = 0,
    cambios_b = 0,
    hora_inicio_real = null,
    reloj_segundos = 0,
    reloj_corriendo = false,
    reloj_actualizado_en = null,
    periodo = 1,
    periodo_estado = 'pendiente',
    periodo_base_segundos = 0,
    timer_etapa = 'WARMUP',
    timer_duracion_seg = 900,
    timer_restante_seg = 900,
    timer_etapas_restante = '{"WARMUP":900,"FIRST_HALF":1500,"HALFTIME":300,"SECOND_HALF":1500}'::jsonb,
    timeout_activo = false,
    timeout_inicio_en = null,
    timeout_duracion_seg = 60,
    timeout_equipo_id = null,
    timer_version = coalesce(v_match.timer_version, 0) + 1,
    timer_actualizado_por = v_actor
  where id = p_match_id
  returning * into v_updated;

  return jsonb_build_object(
    'ok', true,
    'match', to_jsonb(v_updated)
  );
end;
$$;

revoke all on function public.reset_match_stats(uuid) from public;
grant execute on function public.reset_match_stats(uuid) to authenticated;
