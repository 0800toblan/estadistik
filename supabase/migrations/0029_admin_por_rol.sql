-- 0029: Migrar detección de super-admin de email fijo en SQL a rol = 'admin' en public.organizers.
-- Idempotente y sin email personal hardcodeado en el repositorio.
-- IMPORTANTE: aplicar esta migración en Supabase ANTES de desplegar el frontend y las Edge Functions
-- que eliminan ADMIN_EMAIL, para garantizar cero bloqueo de la cuenta administradora.

-- 1) Promover automáticamente a rol = 'admin' la cuenta heredada desde la definición actual
--    de public.is_admin() (si todavía no hay ningún admin en public.organizers).
do $$
declare
  v_def text;
  v_legacy_email text;
  v_admin_uid uuid;
begin
  if not exists (select 1 from public.organizers where rol = 'admin')
     and to_regprocedure('public.is_admin()') is not null then
    v_def := pg_get_functiondef('public.is_admin()'::regprocedure);
    v_legacy_email := substring(v_def from '''([^''@]+@[^''@]+)''');

    if v_legacy_email is not null then
      select id into v_admin_uid
      from auth.users
      where lower(email) = lower(v_legacy_email)
      limit 1;

      if v_admin_uid is not null then
        insert into public.organizers (user_id, rol)
        values (v_admin_uid, 'admin')
        on conflict (user_id) do update set rol = 'admin';
      else
        raise notice 'No se encontró en auth.users el email heredado de is_admin(); asigná rol = ''admin'' manualmente en public.organizers.';
      end if;
    else
      raise notice 'is_admin() ya no contiene un email literal; verificá que exista al menos una fila con rol = ''admin'' en public.organizers.';
    end if;
  end if;
end $$;

-- 2) Normalizar y restringir roles válidos en public.organizers.
update public.organizers
set rol = 'organizador'
where rol is null or rol not in ('admin', 'organizador', 'planillero');

alter table public.organizers
  drop constraint if exists organizers_rol_check;

alter table public.organizers
  add constraint organizers_rol_check
  check (rol in ('admin', 'organizador', 'planillero'));

-- 3) Reemplazar is_admin() para consultar el rol en la tabla (sin email fijo).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organizers
    where user_id = auth.uid()
      and rol = 'admin'
  );
$$;

-- 4) Reforzar can_manage() para incluir explícitamente 'admin' y 'organizador'.
create or replace function public.can_manage()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1
    from public.organizers
    where user_id = auth.uid()
      and coalesce(rol, 'organizador') in ('organizador', 'admin')
  );
$$;

-- 5) Trigger anti-lockout y anti-escalada sobre public.organizers.
create or replace function public.protect_admin_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remaining integer;
begin
  -- SQL Editor y service_role mantienen control total para mantenimiento/recuperación.
  if coalesce(auth.jwt() ->> 'role', '') in ('', 'service_role') then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.rol = 'admin' and not public.is_admin() then
      raise exception 'Solo un administrador puede asignar el rol admin.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.rol = 'admin' and old.rol is distinct from 'admin' and not public.is_admin() then
      raise exception 'Solo un administrador puede asignar el rol admin.'
        using errcode = '42501';
    end if;

    if old.rol = 'admin' and new.rol is distinct from 'admin' then
      select count(*) into v_remaining
      from public.organizers
      where rol = 'admin' and user_id <> old.user_id;

      if v_remaining = 0 then
        raise exception 'No se puede quitar el rol al último administrador.'
          using errcode = '42501';
      end if;
    end if;

    return new;
  end if;

  if tg_op = 'DELETE' and old.rol = 'admin' then
    select count(*) into v_remaining
    from public.organizers
    where rol = 'admin' and user_id <> old.user_id;

    if v_remaining = 0 then
      raise exception 'No se puede eliminar al último administrador.'
        using errcode = '42501';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_admin_role on public.organizers;
create trigger protect_admin_role
  before insert or update or delete on public.organizers
  for each row execute function public.protect_admin_role();

-- 6) Eliminar políticas legacy inseguras o duplicadas detectadas en producción.
drop policy if exists "Escritura autenticada de eventos" on public.match_events;
drop policy if exists "Admin gestiona organizers" on public.organizers;

-- 7) Revocar EXECUTE a public/anon en funciones SECURITY DEFINER expuestas en schema public
--    (y también a authenticated en funciones de trigger). Garantizar authenticated en RLS/RPCs.
do $$
declare
  v_sig text;
  v_auth_fns text[] := array[
    'public.can_edit_match(uuid)',
    'public.can_edit_match_scope(uuid, uuid, boolean)',
    'public.can_manage()',
    'public.can_manage_league(uuid)',
    'public.can_manage_team(uuid)',
    'public.can_sign_team_qr(uuid, uuid)',
    'public.confirm_and_revoke_team_qr()',
    'public.is_admin()',
    'public.is_org_or_admin()',
    'public.is_organizer()',
    'public.is_qr_active(uuid)',
    'public.qr_match_id()',
    'public.qr_scope()',
    'public.qr_token_id()',
    'public.reset_match_stats(uuid)',
    'public.timer_command(uuid, text, jsonb, integer)'
  ];
  v_trigger_fns text[] := array[
    'public.protect_league_owner()',
    'public.protect_qr_match_fields()',
    'public.protect_admin_role()'
  ];
begin
  foreach v_sig in array v_auth_fns loop
    if to_regprocedure(v_sig) is not null then
      execute format('revoke execute on function %s from public, anon', v_sig);
      execute format('grant execute on function %s to authenticated', v_sig);
    end if;
  end loop;

  foreach v_sig in array v_trigger_fns loop
    if to_regprocedure(v_sig) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', v_sig);
    end if;
  end loop;
end $$;
