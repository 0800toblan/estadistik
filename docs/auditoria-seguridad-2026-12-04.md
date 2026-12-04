# Auditoría de seguridad — 2026-12-04

Alcance: aplicación web, políticas RLS de Supabase, autenticación/roles y la Edge Function
`manage-organizers`. Método: revisión del repo y de las migraciones, más pruebas **de solo lectura**
contra la API con la clave `anon` (sin credenciales de usuarios).

## Resumen

| #   | Hallazgo                                                                                 | Severidad              | Estado                                        |
| --- | ---------------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------- |
| 1   | Autorización de `manage-organizers` sin verificar                                        | **Alta (a confirmar)** | Requiere código o prueba con usuario no admin |
| 2   | Admin por email fijo, expuesto en el bundle, sin MFA                                     | Media                  | Recomendación                                 |
| 3   | Planilleros y organizadores editan partidos/stats de cualquier liga, incluso finalizados | Media                  | feat-014                                      |
| 4   | Un organizador puede reasignar `organizador_id` de su liga                               | Media/baja             | feat-014                                      |
| 5   | Un planillero puede agregar jugadores a cualquier equipo                                 | Baja                   | Revisar diseño                                |
| 6   | Lectura pública amplia de datos deportivos                                               | Informativo            | Diseño intencional                            |

## Verificado (evidencia)

- `GET /rest/v1/leagues` con `anon`: **200**, devuelve los datos públicos. Es el comportamiento esperado.
- `GET /rest/v1/organizers` con `anon`: **200 `[]`**. RLS oculta los emails; no hay fuga de organizadores.
- `PATCH /rest/v1/leagues?id=...` con `anon`: **200 `[]`**, sin filas afectadas.
- `POST /rest/v1/teams` con `anon`: **401**, código `42501`, “row-level security policy”. No se puede escribir sin sesión.
- `POST /functions/v1/manage-organizers` (`action: "list"`) sin sesión: **401**. La función exige un usuario autenticado.
- `/auth/v1/settings`: `disable_signup: true`, `anonymous_users: false`, `mailer_autoconfirm: false`.
  Nadie puede auto-registrarse ni entrar como anónimo; las cuentas las crea el admin.
- El bundle de producción **no contiene** `service_role`. La `anon key` es pública por diseño y RLS la contiene.
- `npm audit` (producción) y Gitleaks pasan en CI.

## Hallazgos

### 1. Autorización de `manage-organizers` (Alta, a confirmar)

La función crea usuarios, resetea contraseñas y borra cuentas usando privilegios elevados. El código no está
versionado en el repo (feat-016), así que no se pudo revisar. La prueba sin sesión da 401, pero eso solo demuestra
que exige un JWT: **no** que exija que el JWT sea del admin.

Si la función solo valida “hay un usuario logueado”, cualquier planillero podría invocarla directamente con su
token y crear cuentas, resetear claves o borrar usuarios. La UI de Usuarios no protege: es solo cosmética.

**Qué hacer:** revisar el código de la función y confirmar que, del lado servidor, valide el email/sub del admin
(idealmente contra `public.is_admin()` o `app_metadata`) y devuelva 403 al resto. Probar con una sesión de
planillero. Mientras no se confirme, tratar esta función como el punto más sensible del sistema.

### 2. Admin por email fijo, expuesto y sin MFA (Media)

`ADMIN_EMAIL` está en `src/lib/constants.js`, en `0002` y en `is_admin()` (0005), así que el email del super-admin
es visible en el bundle público. El JWT está firmado por Supabase y no se puede falsificar, pero:

- cualquiera sabe qué cuenta atacar;
- el único control es la contraseña de esa cuenta (no hay MFA);
- si algún día se cambia el email de la cuenta y alguien registra el email viejo, pasaría a ser admin
  (caso borde, hoy mitigado porque el registro está deshabilitado).

**Qué hacer:** activar MFA para la cuenta admin en Supabase Auth; no liberar ese email; evaluar a futuro un
`user_id` fijo o `app_metadata.role` en vez del email (feat-015).

### 3. Edición de partidos y stats sin límite de liga ni de estado (Media)

Las políticas de `matches` y `stats` usan `is_organizer()` para INSERT/UPDATE (y DELETE en stats), sin mirar la
liga ni si el partido está finalizado. Cualquier planillero u organizador puede modificar resultados, reloj o
estadísticas de cualquier partido, incluso cerrado.

Es un problema de **integridad y trazabilidad**, no de confidencialidad. Está anotado como feat-014.

### 4. Reasignación de `organizador_id` (Media/baja)

La política de UPDATE de `leagues` permite al organizador cambiar el dueño de su liga (y tomar una liga sin
asignar). No escala a admin, pero permite transferencias de ownership no auditadas. También feat-014.

### 5. Alta de jugadores sin límite de liga (Baja)

`players` INSERT usa `is_organizer()` sin validar el equipo/liga: un planillero puede agregar jugadores a
cualquier equipo. El comentario de la 0005 dice que es intencional para la planilla; conviene decidir si se
limita a la liga del partido.

### 6. Lectura pública amplia (Informativo)

Ligas, equipos, jugadores, partidos, stats y minuto a minuto son de lectura pública. Es el diseño del producto;
el aviso de privacidad ya cubre qué se publica. Solo verificar que no se sumen datos personales nuevos sin
actualizar ese aviso.

## Controles que están bien

- RLS habilitado en todas las tablas; escritura anónima bloqueada (probado).
- `organizers` no es legible por anónimos; solo cada usuario ve su fila y el admin ve todas.
- Registro y login anónimo deshabilitados; email de cuentas nuevas sin autoconfirmar.
- Funciones `security definer` con `search_path = public` y referencias calificadas.
- `is_organizer()` ahora incluye al admin (feat-028), sin ampliar a planilleros ni organizadores.
- Sin `service_role` en el cliente; Gitleaks y `npm audit` en verde.

## Plan sugerido

1. Confirmar la autorización de `manage-organizers` (código o prueba con planillero). Si falla, corregir ya.
2. Activar MFA para el admin.
3. Implementar feat-014: bloquear edición de partidos finalizados y cambio de dueño de liga.
4. Decidir si el alta de jugadores se limita a la liga.
5. Reevaluar feat-015 (admin por `user_id`/rol en vez de email) cuando haya tiempo.

## Pendiente para cerrar la auditoría

- Código de `manage-organizers` o una sesión de prueba de un usuario no admin.
- Configuración de MFA y políticas de contraseña del proyecto Supabase.
- Revisar logs de Auth/Functions por intentos anómalos (no accesible desde el repo).
