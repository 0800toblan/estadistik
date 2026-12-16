-- 0023: Acceso por QR a planilla con tokens temporales y permisos por scope (feat-047).
-- Scopes soportados:
--   - full:      1 login (planilla completa + reloj)
--   - mesa:      2 logins -> planillero (local + visitante, reloj en solo lectura)
--   - local:     3 logins -> planillero equipo local (reloj y visitante bloqueados)
--   - visitante: 3 logins -> planillero equipo visitante (reloj y local bloqueados)
--   - reloj:     2 o 3 logins -> cronometrista (solo reloj, período, timeout y rotación)
-- Idempotente.

create table if not exists public.match_access_tokens (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  token_hash text not null unique,
  scope text not null check (scope in ('full', 'mesa', 'local', 'visitante', 'reloj')),
  mode text not null default '1' check (mode in ('1', '2', '3')),
  label text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_match_access_tokens_match_active
  on public.match_access_tokens (match_id, revoked_at, expires_at);

alter table public.match_access_tokens enable row level security;

drop policy if exists "organizadores gestionan qr de partidos" on public.match_access_tokens;
create policy "organizadores gestionan qr de partidos"
  on public.match_access_tokens for all to authenticated
  using (public.is_organizer())
  with check (public.is_organizer());

create or replace function public.qr_token_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_raw text;
begin
  v_raw := nullif(auth.jwt() -> 'app_metadata' ->> 'qr_token_id', '');
  if v_raw is null then
    return null;
  end if;
  return v_raw::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

create or replace function public.qr_match_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_raw text;
begin
  v_raw := nullif(auth.jwt() -> 'app_metadata' ->> 'qr_match_id', '');
  if v_raw is null then
    return null;
  end if;
  return v_raw::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

create or replace function public.qr_scope()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'qr_scope', '');
$$;

create or replace function public.is_qr_active(p_match uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_match is not null
    and public.qr_match_id() = p_match
    and public.qr_token_id() is not null
    and exists (
      select 1
      from public.match_access_tokens t
      where t.id = public.qr_token_id()
        and t.match_id = p_match
        and t.revoked_at is null
        and t.expires_at > now()
    );
$$;

create or replace function public.can_edit_match_scope(
  p_match uuid,
  p_team uuid default null,
  p_requires_timer boolean default false
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when public.is_organizer() then public.can_edit_match(p_match)
      when public.is_qr_active(p_match) then exists (
        select 1
        from public.matches m
        where m.id = p_match
          and m.estado <> 'finalizado'
          and (
            (p_requires_timer and public.qr_scope() in ('full', 'reloj'))
            or (
              not p_requires_timer
              and (
                public.qr_scope() in ('full', 'mesa')
                or (public.qr_scope() = 'local' and (p_team is null or p_team = m.equipo_a_id))
                or (public.qr_scope() = 'visitante' and (p_team is null or p_team = m.equipo_b_id))
                or (public.qr_scope() = 'reloj' and p_team is null)
              )
            )
          )
      )
      else false
    end;
$$;

-- ---------- matches ----------
drop policy if exists "planilla edita partidos" on public.matches;
create policy "planilla edita partidos" on public.matches
  for update to authenticated
  using (
    (public.is_organizer() and public.can_edit_match(id))
    or (public.is_qr_active(id) and estado <> 'finalizado')
  )
  with check (
    public.is_organizer()
    or public.is_qr_active(id)
  );

-- ---------- stats ----------
drop policy if exists "planilla carga stats" on public.stats;
create policy "planilla carga stats" on public.stats
  for insert to authenticated
  with check (
    (public.is_organizer() and public.can_edit_match(partido_id))
    or public.can_edit_match_scope(
      partido_id,
      (select p.equipo_id from public.players p where p.id = jugador_id),
      false
    )
  );

drop policy if exists "planilla edita stats" on public.stats;
create policy "planilla edita stats" on public.stats
  for update to authenticated
  using (
    (public.is_organizer() and public.can_edit_match(partido_id))
    or (public.is_qr_active(partido_id) and public.qr_scope() = 'reloj')
    or public.can_edit_match_scope(
      partido_id,
      (select p.equipo_id from public.players p where p.id = jugador_id),
      false
    )
  )
  with check (
    (public.is_organizer() and public.can_edit_match(partido_id))
    or (public.is_qr_active(partido_id) and public.qr_scope() = 'reloj')
    or public.can_edit_match_scope(
      partido_id,
      (select p.equipo_id from public.players p where p.id = jugador_id),
      false
    )
  );

drop policy if exists "planilla borra stats" on public.stats;
create policy "planilla borra stats" on public.stats
  for delete to authenticated
  using (
    (public.is_organizer() and public.can_edit_match(partido_id))
    or public.can_edit_match_scope(
      partido_id,
      (select p.equipo_id from public.players p where p.id = jugador_id),
      false
    )
  );

-- ---------- match_events ----------
drop policy if exists "planilla registra eventos" on public.match_events;
create policy "planilla registra eventos" on public.match_events
  for insert to authenticated
  with check (
    (public.is_organizer() and public.can_edit_match(partido_id))
    or (public.is_qr_active(partido_id) and public.qr_scope() = 'reloj')
    or public.can_edit_match_scope(partido_id, equipo_id, false)
  );

-- ---------- match_roster y match_signatures ----------
drop policy if exists "organizadores escriben roster" on public.match_roster;
create policy "organizadores escriben roster"
  on public.match_roster for all to authenticated
  using (public.is_organizer() or public.can_edit_match_scope(partido_id, equipo_id, false))
  with check (public.is_organizer() or public.can_edit_match_scope(partido_id, equipo_id, false));

drop policy if exists "organizadores escriben firmas" on public.match_signatures;
create policy "organizadores escriben firmas"
  on public.match_signatures for all to authenticated
  using (public.is_organizer() or public.can_edit_match_scope(partido_id, null, false))
  with check (public.is_organizer() or public.can_edit_match_scope(partido_id, null, false));

-- ---------- players (alta rápida desde mesa QR del partido) ----------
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

-- ---------- timer_command: habilita también sesión QR con scope full o reloj ----------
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
  v_duracion integer;
  v_reloj integer;
  v_timeout_activo boolean;
  v_timeout_rem integer := 0;
  v_actor text;
  v_stage text;
  v_stage_dur integer;
  v_timeout_dur integer;
  v_target_rem integer;
  v_delta integer;
  v_hora_ar text;
  v_equipo_id uuid;
  v_etapas jsonb;
  v_base_2t integer;
begin
  if auth.uid() is null or not public.can_edit_match_scope(p_match_id, null, true) then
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

  v_actor := coalesce(
    nullif(auth.jwt() -> 'app_metadata' ->> 'qr_scope', ''),
    nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), ''),
    auth.uid()::text
  );

  if v_match.reloj_corriendo and v_match.reloj_actualizado_en is not null then
    v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_match.reloj_actualizado_en)))::integer);
  end if;

  v_restante := greatest(0, coalesce(v_match.timer_restante_seg, 0) - v_elapsed);
  v_duracion := greatest(1, coalesce(v_match.timer_duracion_seg, 900));
  v_etapas := coalesce(
    v_match.timer_etapas_restante,
    '{"WARMUP":900,"FIRST_HALF":1500,"HALFTIME":300,"SECOND_HALF":1500}'::jsonb
  );
  v_etapas := jsonb_set(v_etapas, array[v_match.timer_etapa], to_jsonb(v_restante), true);

  if v_match.timer_etapa in ('FIRST_HALF', 'SECOND_HALF') then
    v_reloj := least(
      coalesce(v_match.periodo_base_segundos, 0) + v_duracion,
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
    v_delta := greatest(-3600, least(3600, coalesce((p_payload ->> 'delta')::integer, 0)));
    v_restante := greatest(0, least(7200, v_restante + v_delta));
    v_duracion := greatest(v_duracion, v_restante);
    v_etapas := jsonb_set(v_etapas, array[v_match.timer_etapa], to_jsonb(v_restante), true);
    if v_match.timer_etapa in ('FIRST_HALF', 'SECOND_HALF') then
      v_reloj := greatest(
        v_match.periodo_base_segundos,
        v_match.periodo_base_segundos + (v_duracion - v_restante)
      );
    end if;

    update public.matches
    set
      timer_duracion_seg = v_duracion,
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

    v_stage_dur := greatest(
      1,
      least(
        7200,
        coalesce(
          (p_payload ->> 'duration_seg')::integer,
          case v_stage
            when 'WARMUP' then 900
            when 'FIRST_HALF' then 1500
            when 'HALFTIME' then 300
            when 'SECOND_HALF' then 1500
          end
        )
      )
    );

    v_target_rem := greatest(0, least(7200, coalesce((v_etapas ->> v_stage)::integer, v_stage_dur)));
    v_stage_dur := greatest(v_stage_dur, v_target_rem);

    v_base_2t := case
      when coalesce(v_match.periodo_base_segundos, 0) > 0 then v_match.periodo_base_segundos
      else greatest(0, v_reloj - greatest(0, v_stage_dur - v_target_rem))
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
    v_stage_dur := case v_match.timer_etapa
      when 'WARMUP' then 900
      when 'FIRST_HALF' then 1500
      when 'HALFTIME' then 300
      when 'SECOND_HALF' then 1500
      else 900
    end;
    v_etapas := jsonb_set(v_etapas, array[v_match.timer_etapa], to_jsonb(v_stage_dur), true);
    update public.matches
    set
      timer_duracion_seg = v_stage_dur,
      timer_restante_seg = v_stage_dur,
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
    v_timeout_dur := greatest(5, least(600, coalesce((p_payload ->> 'duration_seg')::integer, 60)));
    update public.matches
    set
      timer_restante_seg = v_restante,
      timer_etapas_restante = v_etapas,
      reloj_segundos = v_reloj,
      reloj_corriendo = false,
      reloj_actualizado_en = v_now,
      timeout_activo = true,
      timeout_inicio_en = v_now,
      timeout_duracion_seg = v_timeout_dur,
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
