# Auditoría de seguridad — 2026-12-04

Alcance: aplicación web, políticas RLS de Supabase, autenticación/roles y la Edge Function
`manage-organizers`. Método: revisión del repo, de las migraciones y del código de la función, más pruebas
**de solo lectura** contra la API con la clave `anon` (sin credenciales de usuarios).

## Resumen

| #   | Hallazgo                                                                                 | Severidad   | Estado                                                   |
| --- | ---------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------- |
| 1   | `manage-organizers` no validaba al admin                                                 | —           | **Descartado**: sí lo valida (JWT + email, 403 al resto) |
| 2   | Crear con un email ya registrado resetea su contraseña en silencio                       | Media       | feat-030                                                 |
| 3   | Admin por email fijo expuesto en el bundle, sin MFA y con clave mínima de 6              | Media       | Recomendación / feat-030                                 |
| 4   | Planilleros y organizadores editan partidos/stats de cualquier liga, incluso finalizados | Media       | feat-014                                                 |
| 5   | Un organizador puede reasignar `organizador_id` de su liga                               | Media/baja  | feat-014                                                 |
| 6   | Un planillero puede agregar jugadores a cualquier equipo                                 | Baja        | Revisar diseño                                           |
| 7   | La función devuelve mensajes crudos de Postgres/Auth                                     | Baja        | feat-030                                                 |
| 8   | `reset_password` y `delete` aceptan cualquier `user_id`, no solo organizadores           | Baja        | feat-030                                                 |
| 9   | Sin rate limiting en la función y sin MFA para el admin                                  | Baja/media  | feat-030                                                 |
| 10  | Lectura pública amplia de datos deportivos                                               | Informativo | Diseño intencional                                       |

**Conclusión:** no se encontró una brecha de escalada de privilegios. El punto que había quedado abierto
—si `manage-organizers` validaba al admin o solo la existencia de una sesión— quedó **resuelto a favor de la
seguridad**: la función verifica el JWT contra Auth y exige el email del admin. Los riesgos que quedan son de
**integridad, operación y hardening**, no de acceso indebido.

## La Edge Function `manage-organizers`

Código versionado en `supabase/functions/manage-organizers/index.ts` (feat-016), tal cual está desplegado.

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

### Puntos de hardening (feat-030)

1. **Reset silencioso al crear con un email existente.** Si `createUser` responde “already registered”, la función
   busca al usuario por email y le **cambia la contraseña** con la que mandó el admin, además de agregarlo a
   `organizers`. Un email mal tipeado que coincida con otra cuenta le resetea la clave sin avisar. Además el
   `upsert` no toca `rol`: “habilitar” a un planillero existente lo deja como planillero, aunque la UI lo muestre
   como organizador.
2. **Contraseña mínima de 6 caracteres**, sin complejidad. Para cuentas que administran datos conviene 12+.
3. **Mensajes de error crudos.** Devuelve `error.message` de Auth/Postgres al cliente. Es solo para el admin, pero
   filtra detalles internos.
4. **`reset_password` y `delete` no verifican que el `user_id` sea de un organizador.** El admin puede tocar
   cualquier cuenta de Auth. Es intencional en parte, pero amplía el daño si la sesión del admin se compromete.
5. **`deleteUser` ignora su error.** Primero borra la fila de `organizers` y después la cuenta; si lo segundo
   falla, queda un usuario de Auth huérfano (sin acceso, pero sin limpiar).
6. **Sin rate limiting.** Superficie exclusiva del admin, pero un solo punto de falla.

## Verificado con pruebas de solo lectura

- `GET /rest/v1/leagues` con `anon`: **200**, devuelve los datos públicos. Comportamiento esperado.
- `GET /rest/v1/organizers` con `anon`: **200 `[]`**. RLS oculta los emails; no hay fuga de organizadores.
- `PATCH /rest/v1/leagues?id=...` con `anon`: **200 `[]`**, sin filas afectadas.
- `POST /rest/v1/teams` con `anon`: **401**, código `42501`, “row-level security policy”. No se puede escribir sin
  sesión.
- `POST /functions/v1/manage-organizers` (`action: "list"`) sin sesión: **401**.
- `/auth/v1/settings`: `disable_signup: true`, `anonymous_users: false`, `mailer_autoconfirm: false`. Nadie puede
  auto-registrarse ni entrar como anónimo; las cuentas las crea el admin.
- El bundle de producción **no contiene** `service_role`. La `anon key` es pública por diseño y RLS la contiene.
- `npm audit` (producción) y Gitleaks pasan en CI.

## Hallazgos restantes (fuera de la función)

### Edición de partidos y stats sin límite de liga ni de estado (Media)

Las políticas de `matches` y `stats` usan `is_organizer()` para INSERT/UPDATE (y DELETE en stats), sin mirar la
liga ni si el partido está finalizado. Cualquier planillero u organizador puede modificar resultados, reloj o
estadísticas de cualquier partido, incluso cerrado. Es un problema de **integridad y trazabilidad**, no de
confidencialidad. Anotado como feat-014.

### Reasignación de `organizador_id` (Media/baja)

La política de UPDATE de `leagues` permite al organizador cambiar el dueño de su liga (y tomar una liga sin
asignar). No escala a admin, pero permite transferencias de ownership no auditadas. También feat-014.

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
- `is_organizer()` ahora incluye al admin (feat-028), sin ampliar a planilleros ni organizadores.
- `manage-organizers` valida JWT y email del admin; el resto recibe 403.
- Sin `service_role` en el cliente; Gitleaks y `npm audit` en verde.
- El frontend solo decide qué mostrar; las escrituras se validan igual en la base.

## Plan sugerido

1. **feat-030:** hardening de `manage-organizers` (reset silencioso, política de clave, errores, alcance de
   `user_id`, manejo de errores).
2. Activar **MFA** para el admin y subir la política de contraseñas del proyecto.
3. **feat-014:** bloquear edición de partidos finalizados y cambio de dueño de liga.
4. Decidir si el alta de jugadores se limita a la liga.
5. Reevaluar feat-015 (admin por `user_id`/rol en vez de email) cuando haya tiempo.

## Pendiente para cerrar del todo

- Aplicar la migración `0009_admin_acceso_total.sql` (feat-028) y probar con la cuenta admin.
- Configuración de MFA y políticas de contraseña del proyecto Supabase.
- Revisar logs de Auth/Functions por intentos anómalos (no accesible desde el repo).
