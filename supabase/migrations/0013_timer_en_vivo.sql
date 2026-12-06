-- 0013: Timer en vivo sincronizado por Supabase (etapas, cuenta regresiva, tiempo muerto y control concurrente).
-- Idempotente: se puede aplicar sobre la base productiva sin perder datos.

-- ---------- columnas de timer en matches ----------
alter table public.matches add column if not exists timer_etapa text;
alter table public.matches add column if not exists timer_duracion_seg integer;
alter table public.matches add column if not exists timer_restante_seg integer;
alter table public.matches add column if not exists timeout_activo boolean;
alter table public.matches add column if not exists timeout_inicio_en timestamptz;
alter table public.matches add column if not exists timeout_duracion_seg integer;
alter table public.matches add column if not exists timeout_equipo_id uuid;
alter table public.matches add column if not exists timer_version integer;
alter table public.matches add column if not exists timer_actualizado_por text;

-- Backfill coherente para partidos existentes
update public.matches
set
  timer_etapa = coalesce(
    timer_etapa,
    case
      when coalesce(periodo, 1) = 2 then 'SECOND_HALF'
      when estado = 'en_curso' and coalesce(periodo_estado, 'pendiente') = 'finalizado' then 'HALFTIME'
      when estado = 'en_curso' and coalesce(periodo_estado, 'pendiente') = 'en_curso' then 'FIRST_HALF'
      else 'WARMUP'
    end
  ),
  timer_duracion_seg = coalesce(
    timer_duracion_seg,
    case
      when coalesce(periodo, 1) = 2 then 1500
      when estado = 'en_curso' and coalesce(periodo_estado, 'pendiente') = 'finalizado' then 300
      when estado = 'en_curso' and coalesce(periodo_estado, 'pendiente') = 'en_curso' then 1500
      else 900
    end
  ),
  timer_restante_seg = coalesce(
    timer_restante_seg,
    case
      when coalesce(periodo, 1) = 2 then greatest(0, 1500 - greatest(0, coalesce(reloj_segundos, 0) - coalesce(periodo_base_segundos, 0)))
      when estado = 'en_curso' and coalesce(periodo_estado, 'pendiente') = 'finalizado' then 300
      when estado = 'en_curso' and coalesce(periodo_estado, 'pendiente') = 'en_curso' then greatest(0, 1500 - greatest(0, coalesce(reloj_segundos, 0) - coalesce(periodo_base_segundos, 0)))
      else 900
    end
  ),
  timeout_activo = coalesce(timeout_activo, false),
  timeout_duracion_seg = coalesce(timeout_duracion_seg, 60),
  timer_version = coalesce(timer_version, 0)
where timer_etapa is null
   or timer_duracion_seg is null
   or timer_restante_seg is null
   or timeout_activo is null
   or timeout_duracion_seg is null
   or timer_version is null;

alter table public.matches alter column timer_etapa set default 'WARMUP';
alter table public.matches alter column timer_etapa set not null;
alter table public.matches drop constraint if exists matches_timer_etapa_check;
alter table public.matches
  add constraint matches_timer_etapa_check
  check (timer_etapa in ('WARMUP', 'FIRST_HALF', 'HALFTIME', 'SECOND_HALF'));

alter table public.matches alter column timer_duracion_seg set default 900;
alter table public.matches alter column timer_duracion_seg set not null;
alter table public.matches drop constraint if exists matches_timer_duracion_check;
alter table public.matches
  add constraint matches_timer_duracion_check check (timer_duracion_seg > 0);

alter table public.matches alter column timer_restante_seg set default 900;
alter table public.matches alter column timer_restante_seg set not null;
alter table public.matches drop constraint if exists matches_timer_restante_check;
alter table public.matches
  add constraint matches_timer_restante_check check (timer_restante_seg >= 0);

alter table public.matches alter column timeout_activo set default false;
alter table public.matches alter column timeout_activo set not null;

alter table public.matches alter column timeout_duracion_seg set default 60;
alter table public.matches alter column timeout_duracion_seg set not null;

alter table public.matches alter column timer_version set default 0;
alter table public.matches alter column timer_version set not null;

-- ---------- Realtime en matches y match_events ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'matches'
    ) then
      alter publication supabase_realtime add table public.matches;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'match_events'
    ) then
      alter publication supabase_realtime add table public.match_events;
    end if;
  end if;
end $$;

-- ---------- RPC atómica para controlar el timer entre múltiples planilleros ----------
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
  v_delta integer;
  v_hora_ar text;
  v_equipo_id uuid;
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

  -- Calcular tiempo transcurrido desde el último snapshot usando el reloj del servidor
  if v_match.reloj_corriendo and v_match.reloj_actualizado_en is not null then
    v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_match.reloj_actualizado_en)))::integer);
  end if;

  v_restante := greatest(0, coalesce(v_match.timer_restante_seg, 0) - v_elapsed);

  if v_match.timer_etapa in ('FIRST_HALF', 'SECOND_HALF') then
    v_reloj := least(
      coalesce(v_match.periodo_base_segundos, 0) + coalesce(v_match.timer_duracion_seg, 1500),
      coalesce(v_match.reloj_segundos, 0) + v_elapsed
    );
  else
    v_reloj := coalesce(v_match.reloj_segundos, 0);
  end if;

  -- Evaluar si el tiempo muerto sigue activo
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
    if v_match.timer_etapa in ('FIRST_HALF', 'SECOND_HALF') then
      v_reloj := greatest(
        v_match.periodo_base_segundos,
        v_match.periodo_base_segundos + (v_match.timer_duracion_seg - v_restante)
      );
    end if;

    update public.matches
    set
      timer_restante_seg = v_restante,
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

    update public.matches
    set
      timer_etapa = v_stage,
      timer_duracion_seg = v_stage_dur,
      timer_restante_seg = v_stage_dur,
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
        when v_stage = 'SECOND_HALF' then v_reloj
        else periodo_base_segundos
      end,
      reloj_segundos = case
        when v_stage in ('WARMUP', 'FIRST_HALF') then 0
        else v_reloj
      end,
      timer_version = v_match.timer_version + 1,
      timer_actualizado_por = v_actor
    where id = p_match_id
    returning * into v_updated;

  elsif p_command = 'RESET_STAGE' then
    update public.matches
    set
      timer_restante_seg = timer_duracion_seg,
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

revoke all on function public.timer_command(uuid, text, jsonb, integer) from public;
grant execute on function public.timer_command(uuid, text, jsonb, integer) to authenticated;
