-- 0009: el admin (el email fijo de ADMIN_EMAIL, ver 0005) también cuenta como
-- organizador para las políticas que usan is_organizer(). Así puede cargar
-- partidos, planilla, estadísticas y minuto a minuto aunque no tenga fila en
-- public.organizers. No cambia los permisos de planillero ni de organizador.
-- Idempotente: se puede aplicar más de una vez.
--
-- Requiere 0005_rls_por_rol.sql (public.is_admin). Si falta, el editor devuelve
-- "function public.is_admin() does not exist". Este bloque lo detecta antes.
do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'Falta aplicar 0005_rls_por_rol.sql antes de 0009_admin_acceso_total.sql.';
  end if;
end $$;

create or replace function public.is_organizer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1 from public.organizers where user_id = auth.uid()
  );
$$;
