-- 0009: el admin (el email fijo de ADMIN_EMAIL, ver 0005) también cuenta como
-- organizador para las políticas que usan is_organizer(). Así puede cargar
-- partidos, planilla, estadísticas y minuto a minuto aunque no tenga fila en
-- public.organizers. No cambia los permisos de planillero ni de organizador.
-- Idempotente: se puede aplicar más de una vez.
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
