-- 0014: Persiste el tiempo restante de cada etapa del timer al cambiar entre CALOR, 1T, ET y 2T.
-- Idempotente: se puede aplicar sobre la base productiva sin perder datos.

alter table public.matches add column if not exists timer_etapas_restante jsonb;

update public.matches
set timer_etapas_restante = jsonb_build_object(
  'WARMUP', case when timer_etapa = 'WARMUP' then coalesce(timer_restante_seg, 900) else 900 end,
  'FIRST_HALF', case when timer_etapa = 'FIRST_HALF' then coalesce(timer_restante_seg, 1500) else 1500 end,
  'HALFTIME', case when timer_etapa = 'HALFTIME' then coalesce(timer_restante_seg, 300) else 300 end,
  'SECOND_HALF', case when timer_etapa = 'SECOND_HALF' then coalesce(timer_restante_seg, 1500) else 1500 end
)
where timer_etapas_restante is null;

alter table public.matches
  alter column timer_etapas_restante
  set default '{"WARMUP":900,"FIRST_HALF":1500,"HALFTIME":300,"SECOND_HALF":1500}'::jsonb;
alter table public.matches alter column timer_etapas_restante set not null;

create or replace function public.timer_command(
  p_match_id uuid,
  p_command text,
  p_payload jsonb default '{}'::jsonb,
  p_expected_version integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_match public.matches%rowtype;
  v_updated public.matches%rowtype;
  v_elapsed integer := 0;
  v_restante integer;
  v_reloj integer;
  v_timeout_activo boolean;
  v_timeout_rem integer := 0;
  v_actor text;
  v_stage text;
  v_stage_dur integer;
  v_target_rem integer;
  v_delta integer;
  v_hora_ar text;
  v_equipo_id uuid;
  v_etapas jsonb;
  v_base_2t integer;
begin
  if auth.uid() is null or not public.is_organizer() or not public.can_edit_match(p_match_id) then
    raise exception 'No tenés permisos para controlar el timer de este partido.'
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

  if p_expected_version is not null and v_match.timer_version <> p_expected_version then
    return jsonb_build_object(
      'ok', false,
      'conflict', true,
      'server_now', v_now,
      'match', to_jsonb(v_match)
    );
  end if;

  v_actor := coalesce(auth.jwt() ->> 'email', auth.uid()::text);

  if v_match.reloj_corriendo and v_match.reloj_actualizado_en is not null then
    v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_match.reloj_actualizado_en)))::integer);
  end if;

  v_restante := greatest(0, coalesce(v_match.timer_restante_seg, 0) - v_elapsed);
  v_etapas := coalesce(
    v_match.timer_etapas_restante,
    '{"WARMUP":900,"FIRST_HALF":1500,"HALFTIME":300,"SECOND_HALF":1500}'::jsonb
  );
  v_etapas := jsonb_set(v_etapas, array[v_match.timer_etapa], to_jsonb(v_restante), true);

  if v_match.timer_etapa in ('FIRST_HALF', 'SECOND_HALF') then
    v_reloj := least(
      coalesce(v_match.periodo_base_segundos, 0) + coalesce(v_match.timer_duracion_seg, 1500),
      coalesce(v_match.reloj_segundos, 0) + v_elapsed
    );
  else
    v_reloj := coalesce(v_match.reloj_segundos, 0);
  end if;

  v_timeout_activo := coalesce(v_match.timeout_activo, false);
  if v_timeout_activo and v_match.timeout_inicio_en is not null then
    v_timeout_rem := greatest(
      0,
      coalesce(v_match.timeout_duracion_seg, 60)
        - floor(extract(epoch from (v_now - v_match.timeout_inicio_en)))::integer
    );
    if v_timeout_rem = 0 then
      v_timeout_activo := false;
    end if;
  end if;

  v_hora_ar := to_char(v_now at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI');

  if p_command = 'PLAY' then
    if v_timeout_activo then
      return jsonb_build_object(
        'ok', false,
        'conflict', false,
        'reason', 'TIMEOUT_ACTIVE',
        'server_now', v_now,
        'match', to_jsonb(v_match)
      );
    end if;

    update public.matches
    set
      estado = case
        when timer_etapa in ('FIRST_HALF', 'SECOND_HALF') and estado = 'pendiente' then 'en_curso'
        else estado
      end,
      hora_inicio_real = case
        when timer_etapa = 'FIRST_HALF' and coalesce(hora_inicio_real, '') = '' then v_hora_ar
        else hora_inicio_real
      end,
      periodo = case
        when timer_etapa = 'SECOND_HALF' then 2
        when timer_etapa = 'FIRST_HALF' then 1
        else periodo
      end,
      periodo_estado = case
        when timer_etapa in ('FIRST_HALF', 'SECOND_HALF') then 'en_curso'
        else periodo_estado
      end,
      timer_restante_seg = v_restante,
      timer_etapas_restante = v_etapas,
      reloj_segundos = v_reloj,
      reloj_corriendo = (v_restante > 0),
      reloj_actualizado_en = v_now,
      timeout_activo = false,
      timeout_inicio_en = null,
      timeout_equipo_id = null,
      timer_version = v_match.timer_version + 1,
      timer_actualizado_por = v_actor
    where id = p_match_id
    returning * into v_updated;

  elsif p_command = 'PAUSE' then
    update public.matches
    set
      timer_restante_seg = v_restante,
      timer_etapas_restante = v_etapas,
      reloj_segundos = v_reloj,
      reloj_corriendo = false,
      reloj_actualizado_en = v_now,
      timeout_activo = v_timeout_activo,
      timeout_inicio_en = case when v_timeout_activo then timeout_inicio_en else null end,
      timeout_equipo_id = case when v_timeout_activo then timeout_equipo_id else null end,
      timer_version = v_match.timer_version + 1,
      timer_actualizado_por = v_actor
    where id = p_match_id
    returning * into v_updated;

  elsif p_command = 'ADD_SECONDS' then
    v_delta := coalesce((p_payload ->> 'delta')::integer, 0);
    v_restante := greatest(0, least(v_match.timer_duracion_seg, v_restante + v_delta));
    v_etapas := jsonb_set(v_etapas, array[v_match.timer_etapa], to_jsonb(v_restante), true);
    if v_match.timer_etapa in ('FIRST_HALF', 'SECOND_HALF') then
      v_reloj := greatest(
        v_match.periodo_base_segundos,
        v_match.periodo_base_segundos + (v_match.timer_duracion_seg - v_restante)
      );
    end if;

    update public.matches
    set
      timer_restante_seg = v_restante,
      timer_etapas_restante = v_etapas,
      reloj_segundos = v_reloj,
      reloj_actualizado_en = v_now,
      reloj_corriendo = case when v_restante = 0 then false else reloj_corriendo end,
      timer_version = v_match.timer_version + 1,
      timer_actualizado_por = v_actor
    where id = p_match_id
    returning * into v_updated;

  elsif p_command = 'SET_STAGE' then
    v_stage := coalesce(p_payload ->> 'stage', 'WARMUP');
    if v_stage not in ('WARMUP', 'FIRST_HALF', 'HALFTIME', 'SECOND_HALF') then
      raise exception 'Etapa de timer inválida: %', v_stage using errcode = '22023';
    end if;

    v_stage_dur := coalesce(
      (p_payload ->> 'duration_seg')::integer,
      case v_stage
        when 'WARMUP' then 900
        when 'FIRST_HALF' then 1500
        when 'HALFTIME' then 300
        when 'SECOND_HALF' then 1500
      end
    );

    -- Recuperar el tiempo restante guardado de la etapa destino (persiste al cambiar entre etapas)
    v_target_rem := greatest(
      0,
      least(
        v_stage_dur,
        coalesce((v_etapas ->> v_stage)::integer, v_stage_dur)
      )
    );

    v_base_2t := case
      when v_match.periodo = 2 and coalesce(v_match.periodo_base_segundos, 0) > 0 then v_match.periodo_base_segundos
      else v_reloj
    end;

    update public.matches
    set
      timer_etapa = v_stage,
      timer_duracion_seg = v_stage_dur,
      timer_restante_seg = v_target_rem,
      timer_etapas_restante = v_etapas,
      reloj_corriendo = false,
      reloj_actualizado_en = v_now,
      timeout_activo = false,
      timeout_inicio_en = null,
      timeout_equipo_id = null,
      estado = case
        when v_stage in ('FIRST_HALF', 'HALFTIME', 'SECOND_HALF') and estado = 'pendiente' then 'en_curso'
        else estado
      end,
      hora_inicio_real = case
        when v_stage = 'FIRST_HALF' and coalesce(hora_inicio_real, '') = '' then v_hora_ar
        else hora_inicio_real
      end,
      periodo = case
        when v_stage = 'SECOND_HALF' then 2
        when v_stage in ('WARMUP', 'FIRST_HALF', 'HALFTIME') then 1
        else periodo
      end,
      periodo_estado = case
        when v_stage = 'WARMUP' and estado = 'pendiente' then 'pendiente'
        when v_stage in ('FIRST_HALF', 'SECOND_HALF') then 'en_curso'
        when v_stage = 'HALFTIME' then 'finalizado'
        else periodo_estado
      end,
      periodo_base_segundos = case
        when v_stage in ('WARMUP', 'FIRST_HALF') then 0
        when v_stage = 'SECOND_HALF' then v_base_2t
        else periodo_base_segundos
      end,
      reloj_segundos = case
        when v_stage = 'WARMUP' then 0
        when v_stage = 'FIRST_HALF' then greatest(0, v_stage_dur - v_target_rem)
        when v_stage = 'SECOND_HALF' then v_base_2t + greatest(0, v_stage_dur - v_target_rem)
        else v_reloj
      end,
      timer_version = v_match.timer_version + 1,
      timer_actualizado_por = v_actor
    where id = p_match_id
    returning * into v_updated;

  elsif p_command = 'RESET_STAGE' then
    v_etapas := jsonb_set(v_etapas, array[v_match.timer_etapa], to_jsonb(v_match.timer_duracion_seg), true);
    update public.matches
    set
      timer_restante_seg = timer_duracion_seg,
      timer_etapas_restante = v_etapas,
      reloj_corriendo = false,
      reloj_actualizado_en = v_now,
      reloj_segundos = case
        when timer_etapa in ('FIRST_HALF', 'SECOND_HALF') then periodo_base_segundos
        else reloj_segundos
      end,
      timeout_activo = false,
      timeout_inicio_en = null,
      timeout_equipo_id = null,
      timer_version = v_match.timer_version + 1,
      timer_actualizado_por = v_actor
    where id = p_match_id
    returning * into v_updated;

  elsif p_command = 'START_TIMEOUT' then
    v_equipo_id := nullif(p_payload ->> 'equipo_id', '')::uuid;
    update public.matches
    set
      timer_restante_seg = v_restante,
      timer_etapas_restante = v_etapas,
      reloj_segundos = v_reloj,
      reloj_corriendo = false,
      reloj_actualizado_en = v_now,
      timeout_activo = true,
      timeout_inicio_en = v_now,
      timeout_duracion_seg = coalesce((p_payload ->> 'duration_seg')::integer, 60),
      timeout_equipo_id = v_equipo_id,
      timer_version = v_match.timer_version + 1,
      timer_actualizado_por = v_actor
    where id = p_match_id
    returning * into v_updated;

  elsif p_command = 'CANCEL_TIMEOUT' then
    update public.matches
    set
      timeout_activo = false,
      timeout_inicio_en = null,
      timeout_equipo_id = null,
      timer_version = v_match.timer_version + 1,
      timer_actualizado_por = v_actor
    where id = p_match_id
    returning * into v_updated;

  else
    raise exception 'Comando de timer desconocido: %', p_command using errcode = '22023';
  end if;

  return jsonb_build_object(
    'ok', true,
    'conflict', false,
    'server_now', v_now,
    'match', to_jsonb(v_updated)
  );
end;
$$;
