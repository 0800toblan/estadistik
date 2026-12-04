-- 0011: restaurar is_organizer().
--
-- La 0001 define esta función, pero en la base productiva falta: las tablas y
-- las políticas de lectura están, pero is_organizer() no existe. Al borrarla
-- con CASCADE también se fueron las políticas "organizadores escriben", así que
-- la base quedó sin ninguna política de escritura.
--
-- La 0005 la necesita para crear las políticas por rol. Si no existe, el editor
-- devuelve "function public.is_organizer() does not exist".
--
-- Se crea SOLO si falta. Si ya existe, no se toca: después de 0009 la versión
-- vigente incluye al admin y volver a correr 0011 no debe pisarla.
--
-- Aplicar antes de 0005_rls_por_rol.sql.

do $migration$
begin
  if to_regprocedure('public.is_organizer()') is null then
    execute $fn$
      create function public.is_organizer()
      returns boolean
      language sql
      stable
      security definer
      set search_path = public
      as $body$
        select exists (select 1 from public.organizers where user_id = auth.uid());
      $body$;
    $fn$;
  end if;
end $migration$;
