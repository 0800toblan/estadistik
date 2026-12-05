# Auditoría de seguridad — 2026-12-04

Alcance: aplicación web, políticas RLS de Supabase, autenticación/roles y la Edge Function
`manage-organizers`. Método: revisión del repo, de las migraciones y del código de la función, más pruebas
**de solo lectura** contra la API con la clave `anon` (sin credenciales de usuarios).

## Resumen

> **Actualización post-cierre (2026-12-04):** al aplicar `0009` en Supabase apareció que la migración
> `0005_rls_por_rol.sql` **nunca se aplicó** a la base de producción: `public.is_admin()` no existe. Además, la
> función base `is_organizer()` tampoco existe (se borró con CASCADE y se llevó las políticas de escritura), así
> que la base quedó con RLS y lectura pública pero **sin políticas de escritura**. Se corrigió aplicando `0010`,
> `0011`, `0005` y `0009` y se verificó por API. Fue un hallazgo **Alto** de configuración (ya resuelto), no de
> acceso anónimo. Ver `feat-031`.

| #   | Hallazgo                                                                                 | Severidad   | Estado                                                   |
| --- | ---------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------- |
| 1   | `manage-organizers` no validaba al admin                                                 | —           | **Descartado**: sí lo valida (JWT + email, 403 al resto) |
| 2   | Usuarios creados como planillero quedaban con `rol = 'organizador'`                      | Media       | **Corregido en feat-030** (falta deploy)                 |
| 3   | Crear con un email ya registrado resetea su contraseña en silencio                       | Media       | **Corregido en feat-030** (falta deploy)                 |
| 4   | Admin por email fijo expuesto en el bundle, sin MFA y con clave mínima de 6              | Media       | Recomendación / feat-030                                 |
| 5   | Planilleros y organizadores editan partidos/stats de cualquier liga, incluso finalizados | Media       | feat-014                                                 |
| 6   | Un organizador puede reasignar `organizador_id` de su liga                               | Media/baja  | feat-014                                                 |
| 7   | Un planillero puede agregar jugadores a cualquier equipo                                 | Baja        | Revisar diseño                                           |
| 8   | La función devuelve mensajes crudos de Postgres/Auth                                     | Baja        | **Corregido en feat-030**                                |
| 9   | `reset_password` y `delete` aceptan cualquier `user_id`, no solo organizadores           | Baja        | **Corregido en feat-030**                                |
| 10  | Sin rate limiting en la función y sin MFA para el admin                                  | Baja/media  | feat-030 / configuración                                 |
| 11  | Lectura pública amplia de datos deportivos                                               | Informativo | Diseño intencional                                       |

**Conclusión:** no se encontró una brecha de escalada desde una cuenta anónima ni desde `manage-organizers`: la
función valida el JWT y exige el email del admin. Pero la base productiva está incompleta: `0005` nunca se aplicó
y `is_organizer()` tampoco existe. Al borrarse esa función con CASCADE se fueron las políticas
`"organizadores escriben"`, así que hoy **no hay políticas de escritura**: ni organizadores ni planilleros pueden
escribir desde la app. Es un hallazgo **Alto** de configuración, no de código; ver `feat-031`.

También apareció un problema de **asignación de rol**: como la tabla `organizers` tiene `rol` con default
`'organizador'` y la función insertaba solo `user_id`, un usuario creado como planillero quedaba con permisos de
organizador en la base. Está corregido en el código de feat-030 (falta desplegar).

## La Edge Function `manage-organizers`

Código versionado en `supabase/functions/manage-organizers/index.ts` (feat-016). La versión endurecida de feat-030
todavía **no está desplegada**.

### Lo que hace bien

1. **Exige token:** si no hay `Authorization: Bearer`, responde 401.
2. **Verifica el JWT del lado servidor:** `supabaseAdmin.auth.getUser(token)` valida la firma contra Auth. No
   confía en datos del cliente.
3. **Exige al admin:** compara `user.email` con `ADMIN_EMAIL` y devuelve **403** a cualquier otra cuenta. No basta
   con estar logueado.
4. **El cliente con `service_role` se crea después** de las validaciones, no antes.
5. Las cuatro acciones (`list`, `create`, `reset_password`, `delete`) están detrás del mismo control.
6. `delete` impide que el admin borre su propio usuario.

Esto descarta la hipótesis de que un planillero pudiera crear usuarios, resetear claves o borrar cuentas
invocando la función directamente. La UI de Usuarios no es el único control: la función también valida.

### Hallazgos y correcciones (feat-030)

**Corregido en el código (falta desplegar):**

1. **Rol por defecto inseguro (Media).** La tabla `organizers` tiene `rol` con default `'organizador'` y la función
   insertaba solo `user_id`. Un usuario creado como **planillero** quedaba con `rol = 'organizador'` y
   `can_manage()` le daba permisos de gestión. Ahora `create` recibe y valida `rol` (`planillero` si falta) y lo
   escribe explícitamente.
2. **Reset silencioso al crear con un email existente (Media).** Si `createUser` respondía “already registered”, la
   función buscaba al usuario y le **cambiaba la contraseña** con la que mandó el admin. Ahora responde **409** y no
   toca la cuenta existente; para cambiarla hay que usar «Cambiar contraseña».
3. **Contraseña débil (Media).** Mínimo 12 caracteres y combinación de letras y números, tanto en la función como en
   la UI (`src/lib/userRules.js`, con tests).
4. **Errores internos crudos (Baja).** Los errores de Auth/Postgres se registran en el log; al cliente le llega un
   mensaje genérico.
5. **`reset_password` y `delete` sin alcance (Baja).** Ahora verifican que el `user_id` tenga fila en `organizers`.
6. **`deleteUser` con error ignorado (Baja).** Se borra primero la cuenta de Auth y el FK `on delete cascade` limpia
   `organizers`; si falla, no se toca la fila. Al crear, si falla el alta en `organizers`, se revierte la cuenta de
   Auth.

**Pendiente (no se resuelve solo con código):**

- **Sin rate limiting** en la función: la instancia es efímera; conviene apoyarse en el gateway de Supabase.
- **MFA del admin** y política de contraseñas del proyecto: configuración de Supabase Auth.
- **Deploy:** `supabase functions deploy manage-organizers` para que los cambios rijan en producción.

## Verificado con pruebas de solo lectura

- `GET /rest/v1/leagues` con `anon`: **200**, devuelve los datos públicos. Comportamiento esperado.
- `GET /rest/v1/organizers` con `anon`: **200 `[]`**. RLS oculta los emails; no hay fuga de organizadores.
- `PATCH /rest/v1/leagues?id=...` con `anon`: **200 `[]`**, sin filas afectadas.
- `POST /rest/v1/teams` con `anon`: **401**, código `42501`, “row-level security policy”. No se puede escribir sin
  sesión.
- `POST /functions/v1/manage-organizers` (`action: "list"`) sin sesión: **401**.
- `POST /rest/v1/rpc/is_admin` y `/rpc/is_organizer` con `anon`: **404** → ninguna de las dos existe en el
  proyecto. Las columnas de `0003` (`stats.dorsal`), `0004` (`organizers.rol`, `match_events`, reloj), `0006`
  (`periodo`, `segundo_periodo`) y `0007` (`ronda/fase/zona/etapa`) sí existen. Faltan **`0005` y `0011`**; `0010`
  ya se aplicó (`organizador_id` es `uuid`).
- `/auth/v1/settings`: `disable_signup: true`, `anonymous_users: false`, `mailer_autoconfirm: false`. Nadie puede
  auto-registrarse ni entrar como anónimo; las cuentas las crea el admin.
- El bundle de producción **no contiene** `service_role`. La `anon key` es pública por diseño y RLS la contiene.
- `npm audit` (producción) y Gitleaks pasan en CI.

## Hallazgos restantes (fuera de la función)

### Migración 0005 faltante (Alta, detectada y resuelta post-cierre)

La migración `0005_rls_por_rol.sql` **nunca se aplicó** al proyecto de Supabase. El síntoma fue el error
`42883: function public.is_admin() does not exist` al intentar aplicar `0009`. Además, la función base
`is_organizer()` (definida en `0001`) **tampoco existía**: al borrarla con CASCADE se llevó las políticas
`"organizadores escriben"`. Consecuencia: la base quedó con RLS activo y lectura pública, pero **sin ninguna
política de escritura**, así que nadie (ni organizadores ni planilleros) podía escribir desde la app; solo
`service_role`. La UI respeta los roles, pero la base no tenía las políticas.

**Resuelto el 2026-12-04.** Se aplicaron, en este orden:

1. `0010_fix_organizador_id_uuid.sql` (pasa `leagues.organizador_id` de `text` a `uuid`).
2. `0011_restaurar_is_organizer.sql` (recrea `is_organizer()`).
3. `0005_rls_por_rol.sql` (políticas por rol).
4. `0009_admin_acceso_total.sql` (el admin entra como organizador).

Verificado por API: las 5 funciones existen, la lectura pública responde 200 y la escritura anónima sigue en 401.
`0005` y `0009` tienen guards que avisan si falta una dependencia. Seguimiento en `feat-031`.

Detalle del segundo error: en bases creadas antes de `0004`, `leagues.organizador_id` quedó como `text`. El
`add column if not exists` de `0004` no cambia el tipo de una columna existente, así que `0005` falla al comparar
`l.organizador_id = auth.uid()` con `operator does not exist: text = uuid`. `0010` normaliza los valores, pasa la
columna a `uuid`, agrega la FK a `auth.users` y el índice.

Detalle del tercer error: `0005` crea políticas que usan `public.is_organizer()`. Si la función no existe, el
editor falla con `42883: function public.is_organizer() does not exist`. `0011` la recrea tal como la define
`0001`; `0009` después la redefine para incluir al admin.

### Edición de partidos y stats sin límite de liga ni de estado (Media, corregido en feat-014)

Las políticas de `matches` y `stats` usan `is_organizer()` para INSERT/UPDATE (y DELETE en stats), sin mirar la
liga ni si el partido está finalizado. Cualquier planillero u organizador puede modificar resultados, reloj o
estadísticas de cualquier partido, incluso cerrado. Es un problema de **integridad y trazabilidad**, no de
confidencialidad.

**Corregido en `0012_partidos_finalizados_y_dueno_liga.sql` (falta aplicar):** `can_edit_match()` deja editar los
partidos no finalizados a cualquier `is_organizer()` y los finalizados solo a `can_manage_league()` (organizador de
la liga o admin). Se aplica a `matches`, `stats` y `match_events`.

### Reasignación de `organizador_id` (Media/baja, corregido en feat-014)

La política de UPDATE de `leagues` permite al organizador cambiar el dueño de su liga (y tomar una liga sin
asignar). No escala a admin, pero permite transferencias de ownership no auditadas.

**Corregido en `0012_partidos_finalizados_y_dueno_liga.sql` (falta aplicar):** el trigger `protect_league_owner`
bloquea el cambio de `organizador_id` salvo al admin. El SQL Editor y `service_role` no se ven afectados.

### Alta de jugadores sin límite de liga (Baja)

`players` INSERT usa `is_organizer()` sin validar el equipo/liga: un planillero puede agregar jugadores a cualquier
equipo. El comentario de la 0005 dice que es intencional para la planilla; conviene decidir si se limita a la liga
del partido.

### Admin por email fijo, expuesto y sin MFA (Media)

`ADMIN_EMAIL` está en `src/lib/constants.js`, en la Edge Function, en `0002` y en `is_admin()` (0005), así que el
email del super-admin es visible en el bundle público. El JWT está firmado por Supabase y no se puede falsificar,
pero:

- cualquiera sabe qué cuenta atacar;
- el único control es la contraseña (hoy de 6 caracteres mínimo, sin MFA);
- si algún día se cambia el email de la cuenta y alguien registra el email viejo, pasaría a ser admin (hoy mitigado
  porque el registro está deshabilitado).

**Qué hacer:** activar MFA para la cuenta admin en Supabase Auth; no liberar ese email; evaluar a futuro un
`user_id` fijo o `app_metadata.role` en vez del email (feat-015).

### Lectura pública amplia (Informativo)

Ligas, equipos, jugadores, partidos, stats y minuto a minuto son de lectura pública. Es el diseño del producto; el
aviso de privacidad ya cubre qué se publica. Solo verificar que no se sumen datos personales nuevos sin actualizar
ese aviso.

## Controles que están bien

- RLS habilitado en todas las tablas; escritura anónima bloqueada (probado).
- `organizers` no es legible por anónimos; solo cada usuario ve su fila y el admin ve todas.
- Registro y login anónimo deshabilitados; email de cuentas nuevas sin autoconfirmar.
- Funciones `security definer` con `search_path = public` y referencias calificadas.
- `is_organizer()` incluye al admin desde `0009` (aplicada), sin ampliar a planilleros ni organizadores.
- `manage-organizers` valida JWT y email del admin; el resto recibe 403.
- Sin `service_role` en el cliente; Gitleaks y `npm audit` en verde.
- El frontend solo decide qué mostrar; las escrituras se validan igual en la base.

## Plan sugerido

1. **Migraciones aplicadas** (feat-031/feat-028): `0010`, `0011`, `0005` y `0009` ya están en Supabase. La base
   separa roles y el admin tiene acceso total. Verificado por API (funciones y RLS).
2. **feat-030 (desplegado, falta probar):** hardening de `manage-organizers` (rol por defecto, reset silencioso,
   política de clave, errores, alcance de `user_id`, manejo de errores). La función ya está desplegada; falta la
   prueba funcional con la cuenta admin.
3. Activar **MFA** para el admin y subir la política de contraseñas del proyecto.
4. **feat-014 (implementado, falta aplicar):** `0012_partidos_finalizados_y_dueno_liga.sql` bloquea la edición de
   partidos finalizados por planilleros y el cambio de dueño de liga por organizadores. Aplicar en Supabase y probar.
5. Decidir si el alta de jugadores se limita a la liga.
6. Reevaluar feat-015 (admin por `user_id`/rol en vez de email) cuando haya tiempo.

## Pendiente para cerrar del todo

- Probar `manage-organizers` con la cuenta admin (feat-030): alta de planillero/organizador, clave corta, email
  repetido, reset y borrado.
- Aplicar `0012_partidos_finalizados_y_dueno_liga.sql` (feat-014) y probar: planillero no edita un partido
  finalizado; organizador de la liga sí puede reabrirlo; organizador no cambia `organizador_id`.
- Configuración de MFA y políticas de contraseña del proyecto Supabase.
- Revisar logs de Auth/Functions por intentos anómalos (no accesible desde el repo).
