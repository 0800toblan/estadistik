-- 0010: leagues.organizador_id debe ser uuid.
--
-- En bases donde la columna se creó antes de 0004 como text, el
-- "add column if not exists" de 0004 no la cambió de tipo ni creó la FK.
-- Las políticas de 0005 comparan organizador_id con auth.uid() (uuid) y fallan
-- con "operator does not exist: text = uuid".
--
-- Es una reparación: en una base nueva (0004 crea la columna como uuid) no hace
-- nada. En una base con el tipo viejo, aplicarla ANTES de 0005.
-- Idempotente.

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'leagues'
      and column_name = 'organizador_id'
      and data_type <> 'uuid'
  ) then
    -- Normalizar espacios y valores vacíos.
    update public.leagues
    set organizador_id = nullif(trim(organizador_id), '')
    where organizador_id is not null;

    -- Cualquier valor que no sea un UUID queda sin asignar (no se puede castear).
    update public.leagues
    set organizador_id = null
    where organizador_id is not null
      and organizador_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

    execute 'alter table public.leagues
      alter column organizador_id type uuid
      using organizador_id::uuid';
  end if;
end $$;

-- FK que 0004 no pudo crear cuando la columna ya existía.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'leagues_organizador_id_fkey'
      and conrelid = 'public.leagues'::regclass
  ) then
    execute 'alter table public.leagues
      add constraint leagues_organizador_id_fkey
      foreign key (organizador_id) references auth.users(id) on delete set null
      not valid';
  end if;
end $$;

-- Validar los datos existentes sin romper si alguno quedó huérfano.
do $$
begin
  begin
    execute 'alter table public.leagues validate constraint leagues_organizador_id_fkey';
  exception when others then
    raise notice 'La FK leagues_organizador_id_fkey quedó sin validar: %', sqlerrm;
  end;
end $$;

create index if not exists leagues_organizador_id_idx on public.leagues (organizador_id);
