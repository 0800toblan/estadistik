# Progreso de sesiones

Estado actual del trabajo. Se actualiza al cerrar cada sesión (ver "Cierre de sesión" en `AGENTS.md`).
El backlog completo está en `feature_list.json`.

## Estado actual (Current State)

**Última actualización (Last Updated):** 2026-12-22
**Tarea activa:** `feat-015` y `feat-050` listas en `chore/public-repo-hardening` (PR #83 mergeado en `main`)
**Rama:** `chore/public-repo-hardening`

### Hecho (What's Done)

- **Blindaje para repo público (`feat-015` y `feat-050`):** migraciones `0029_admin_por_rol.sql` y `0030_limpiar_politicas_legacy_rls.sql` aplicadas y verificadas en producción (1 cuenta promovida a `rol = 'admin'`, 7 políticas legacy de escritura y 6 de lectura duplicadas eliminadas, `EXECUTE` revocado a `public`/`anon` en 19 funciones `SECURITY DEFINER` y a `authenticated` en 3 triggers, 0 hallazgos `anon_security_definer_function_executable`); eliminación de `ADMIN_EMAIL` / `isSuperAdmin` en frontend y Edge Functions; `manage-organizers` (v4), `planillas-sso` (v1) y `redeem-match-qr` (v7) desplegadas con CORS estricto, `Cache-Control: no-store` y errores genéricos; `openPlanillasWithSso` migrado a OTP de un solo uso (`planillas-sso`) + `popup.opener = null`; `public/theme-init.js` + CSP estricta en `vercel.json` (web y planillas); Dependabot alerts y automated security fixes activados; `SECURITY.md`.
- **PR #83 (`feat-049`):** Monedita (`https://monedita.ar/estadistik`), `MateIcon`, splash post-descarga y tras 10 interacciones seguras mergeado en `main` (`3aee6db`).
- PR #80 (`feat-047`: acceso QR y vistas adaptativas 1/2/3 logins) y PR #81 (`chore/security-hardening-main`: hook `pre-push`, headers HTTP, hardening QR, `0024` y `0025`) mergeados en `main`.
- Vista `Firmas` (`SignaturesView.jsx`) exclusiva para organizador/admin con auto-login hacia `korfball-planillas`, botones compactos en tarjetas, filtro Jornada/Fecha y orden `ASC`/`DESC`.
- QRs de firmas por equipo (`0026_qr_team_signatures.sql`, `TeamSignatureQrModal.jsx`) con baja manual y automática al confirmar (`0028_confirm_team_qr_signatures.sql`) sincronizada por Realtime.
- Modo **En Revisión** (`0027_estado_en_revision.sql`, `RevisionMatchPanel.jsx`) al reabrir partidos finalizados con lista ordenada Varón/Mujer y registro separado `revision_cambios` sin ensuciar incidencias; fix de `periodo_estado` en `reabrir()`.
- Estándar de PRs documentado en `.github/PULL_REQUEST_TEMPLATE.md` y `AGENTS.md`; `README.md` actualizado sin datos sensibles.

- CI en `main` (PRs #10, #11, #13): Prettier, ESLint, Vitest (32 tests), auditoría de dependencias, Gitleaks y
  deploy a Vercel desde GitHub Actions.
- Deploy colgado en "Building…": la CLI de Vercel mandaba el autor del commit del checkout (en un PR, quien lo
  abrió) y Vercel bloqueaba el deploy por no ser miembro del equipo. Se corrigió borrando `.git` antes de la CLI.
  Verificado: previews y producción terminan en ~50 s; https://estadistik.vercel.app responde HTTP 200.
- `App.jsx` modularizado (PRs #14, #15 y #16).
- Harness (PR #17): `AGENTS.md`, `feature_list.json`, `init.sh` con los mismos chequeos que el CI, skills en
  `.agents/skills/` con `.claude/skills` como enlace local.
- Dependabot: se revisaron las PR #18 (actions) y #19 (npm). La #19 se cerró (no instalaba: ERESOLVE de ESLint 10
  contra `eslint-plugin-react`) y se reemplazó por #20 (supabase-js + lucide-react) y #23 (React 19 + Vite 8 +
  plugin-react 6). En #23 se dejó `eslint-plugin-react-hooks` en 5.2.0: la 7 activa `react-hooks/set-state-in-effect`
  y da 10 errores en efectos existentes (queda como feat-023); Dependabot ignora ese major. CI, Deploy y Seguridad
  en verde.
- Aviso de privacidad (feat-024): pantalla bloqueante luego del splash, con qué datos se publican, cuentas de
  organizador, terceros, almacenamiento local, menores y derechos de la Ley 25.326. Aceptación versionada en
  `localStorage`; se puede releer desde el pie de Inicio, el menú móvil y el header de escritorio.
- Tiempos y minutos (feat-025): reloj por tiempos de 25 minutos netos con inicio y fin de 1er y 2do tiempo,
  `MINUTO` (tiempo muerto) limitado a 2 por equipo y por tiempo, y minuto a minuto con indicador `1T/2T`.
  Lógica de reloj en `src/lib/clock.js` (12 tests nuevos) y migración `0006_tiempos_y_minutos.sql` aplicada.
  PR #27 mergeado con CI, preview y seguridad en verde.
- Jornadas y empates (feat-026): migraciones `0007_jornadas_torneo.sql` (ronda/fase/zona/etapa) y
  `0008_fix_ronda_jornadas.sql` (renumera por fecha), persistencia al generar el fixture y calendario de Copa
  agrupado por jornada con estado, resultados y empates. Aprobado en local por el usuario (desktop y mobile) y
  PR #28 mergeado con CI, preview y seguridad en verde.
- Cuartos desde Copa (feat-027): el botón ahora se muestra a los organizadores y crea CF1 (3.° vs 6.°) y
  CF2 (4.° vs 5.°) con fase copa, ronda 11 y estado pendiente. Lógica pura en `src/lib/copa.js` (9 tests) y
  confirmación antes de escribir. Aprobado en local y PR #30 mergeado con CI, preview y seguridad en verde.
- Guardado bloqueado (feat-006): si la base rechaza un guardado por permisos (RLS), `flush` vuelve a leer la base,
  descarta el cambio rechazado y muestra qué se perdió (`src/lib/saveRecovery.js`, 4 tests). Antes, el cambio
  quedaba para siempre en el diff y bloqueaba todos los guardados siguientes. Probado en local y PR #32 mergeado
  con CI, preview y seguridad en verde.
- Renombrar liga (feat-007): el upsert de `saveDiff` chocaba con la política de INSERT de `leagues` (alta solo
  admin) incluso al editar, así que un organizador no admin no podía renombrar la suya. Ahora las ligas existentes
  se guardan con `update` y las altas con `insert` (2 tests nuevos). PR #34 mergeado con CI y preview en verde.
- Admin con acceso total (feat-028): `is_organizer()` no incluía al admin, así que sin fila en `organizers` la
  base le rechazaba partidos, planilla, estadísticas y minuto a minuto. La migración
  `0009_admin_acceso_total.sql` hace que el admin también cuente como organizador, sin ampliar los permisos de
  planillero ni de organizador. PR #35 mergeado; `0009` aplicada y verificada por API.
- Auditoría de seguridad (feat-029, cerrada): informe en `docs/auditoria-seguridad-2026-12-04.md`. RLS, Auth y la
  Edge Function revisadas. `manage-organizers` sí valida el JWT contra Auth y exige el email del admin, así que no
  hay escalada de privilegios; quedan problemas de hardening (feat-030) e integridad (feat-014).
- Edge Function versionada (feat-016): el código de `manage-organizers` está en
  `supabase/functions/manage-organizers/index.ts` (PR #37). La versión endurecida de feat-030 está desplegada.
- Hardening de `manage-organizers` (feat-030, hecho): al revisar el código apareció que los usuarios creados
  como planillero quedaban con `rol = 'organizador'` por el default de la tabla. Ahora la función escribe el rol
  explícito, rechaza emails ya registrados sin resetear la clave, exige 12 caracteres con letras y números, no
  devuelve errores internos crudos y limita reset/delete a filas de `organizers`. La UI usa `src/lib/userRules.js`
  (7 tests). PR #39 mergeado; desplegada el 2026-12-04 y probada con la cuenta admin el 2026-12-05.
- Migraciones 0011/0005/0009 aplicadas (feat-031, hecho): la base productiva tenía `is_admin()` e
  `is_organizer()` faltantes, `leagues.organizador_id` como `text` y ninguna política de escritura. Se aplicaron
  `0010` (ya estaba), `0011_restaurar_is_organizer.sql`, `0005_rls_por_rol.sql` y `0009_admin_acceso_total.sql`.
  Verificado por API: las 5 funciones existen y devuelven `false` para anon; lectura pública 200; escritura anónima 401.
- `manage-organizers` desplegada y probada (feat-030, hecho): alta de planillero y de organizador, email repetido
  (409 sin reset), clave corta, reset y borrado verificados con la cuenta admin.
- RLS de partidos finalizados y dueño de liga (feat-014, hecho): la `0012_partidos_finalizados_y_dueno_liga.sql`
  agrega `can_edit_match()` (no finalizados para cualquier `is_organizer`; finalizados solo para el organizador de
  la liga o admin) y lo aplica a `matches`, `stats` y `match_events`. Un trigger bloquea el cambio de
  `leagues.organizador_id` salvo al admin. La UI ya restringía ambos casos. Aplicada y probada el 2026-12-05.
- Chequeo de `COLUMNS` contra migraciones (feat-021, hecho): `schemaMigrations.js` extrae las columnas de los
  `create table` y `alter table ... add column` de `supabase/migrations/`; `schemaMigrations.test.js` verifica que
  cada columna de `COLUMNS` (`syncDb.js`, ahora exportado) exista. Corre en `npm test` y en el CI.
- Fecha por defecto en hora local (feat-013, hecho): `fechaISOLocal()` en `formatters.js` usa los getters locales en
  vez de `toISOString()`. Reemplazado en alta de partido, generador de fixture y cuartos desde Copa, así que después
  de las 21 h ya no propone el día siguiente.
- Borrar partido desde el listado (feat-020, hecho): `MatchesView` guardaba `deleteTarget` pero no renderizaba
  `DeleteMatchModal`; ahora lo muestra y avisa con un toast. Probado en celu y escritorio (PR #48).
- IDs válidos fuera de HTTPS (feat-012, hecho): `uid()` siempre devuelve un UUID v4. Si no hay `crypto.randomUUID`
  (http por IP), arma 16 bytes con `crypto.getRandomValues` y fija versión/variante; con test de los tres caminos.
- Documentación al día (feat-019, hecho): README con las 12 migraciones, `.env.example`, estructura, CI/deploy y
  roles; se quitó `@vercel/analytics` (no se usaba) y se corrigió el comentario de `syncDb.js`.
- Minuto a minuto confiable (feat-011, hecho): `eventoStat()` en `src/lib/eventos.js` y `bump()` ahora registran
  un evento `<CAMPO>_ANULADO` al corregir una stat, así el gol descontado queda reflejado sin borrar filas. El aviso
  por insert fallido ya existía. PR #51 mergeado.
- Planilla en vivo a pantalla completa (feat-034, PR #55 abierta): `MatchView` gana un modo inmersivo con
  `position: fixed` (z-index 45) que reutiliza `LiveTeamPanel`.
- Fila de jugador responsive (feat-035, hecha): con muchas stats el resumen empujaba la fila (596 px) más allá del
  ancho de la pantalla y el botón CAMBIO quedaba fuera. Ahora los contenedores pueden achicarse (`min-width: 0`) y
  el resumen de stats envuelve en varias líneas; el encabezado del panel también envuelve en pantallas angostas.
  Medido a 320, 390 y 1440 px: el último botón queda siempre dentro del viewport.
- Generador de flyers PNG (feat-036, hecha en `feature/generador-flyers`): acceso restringido a usuarios habilitados
  (`canEdit`) en `TopNav.jsx`, `HomeView.jsx`, `StatsView.jsx` y `App.jsx`. Generador QR puro ISO/IEC 18004 en
  `src/lib/qrCode.js` (4 tests), lógica pura en `src/lib/flyers.js` (11 tests, guiado por jornadas y partidos sin
  fechas, límites de caracteres), Canvas 2D en `src/lib/flyerCanvas.js` (QR en 9:16 y siempre en Promo App, footer
  limpio, Tops sin sexo con Top 3 ampliado y Top Valoración con positivas destacadas, MVP por partido solo finalizados,
  Matchday completo y por cruce lado a lado con empate neutro `#C8CCD4` y dorado `#E3A63E`, En vivo con arena
  protagonista y divisor flúor, Promo App con grilla 2 columnas en Feed para 5–6 ítems y modo Identidad ESTADISTIK
  Manifiesto Telemetría). Verificado en local por el usuario, en Chrome headless y con CI checks en verde (141 tests).

### Próximo (What's Next)

1. Mergear la PR de `feature/generador-flyers` hacia `main` cuando pasen los checks de GitHub Actions.
2. Etapa siguiente de la planilla: cancha horizontal con defensa/ataque mostrando solo el equipo seleccionado.
3. Configuración diferida, cuando el usuario la retome: **feat-032** (Auth de Supabase: MFA y contraseñas) y
   **feat-033** (secrets de Dependabot para el preview de Vercel).
4. Backlog retomable: feat-008 (partido en vivo público), feat-010 (Copa), feat-023 (react-hooks 7), feat-018
   (estilos inline a Tailwind) y feat-015 (admin por rol, a definir por el requisito de admin por email).

## Bloqueos / riesgos (Blockers / Risks)

- feat-022 bloqueada: ESLint 10 no instala mientras `eslint-plugin-react` no publique soporte (ver `dependabot.yml`).
- feat-023 pendiente: `eslint-plugin-react-hooks` 7 marca 10 `setState` dentro de `useEffect`; hay que refactorizar
  esos efectos antes de subir el plugin.
- Los PRs de Dependabot dejan `Preview` en rojo: los workflows disparados por Dependabot no leen los secrets de
  Actions; quedó como feat-033 (Settings → Secrets and variables → Dependabot).
- Las migraciones no se pueden probar localmente (no hay Supabase CLI configurado). La 0006 ya se aplicó a mano en
  el SQL Editor y se verificó por API; la 0007 todavía no está aplicada.
- feat-026: `computeLockedBracket` asume ida y vuelta (30 partidos para 6 equipos). Si un fixture se genera solo
  de ida, la barra de progreso y los bloqueos matemáticos quedan calculados sobre 30; el calendario sí muestra las
  jornadas reales.
- La protección de rama de `main` (checks obligatorios) la tiene que activar el dueño del repo.
- feat-025: el flujo se probó en local en escritorio; falta la pasada visual en celu (DevTools) del panel de tiempos
  y minutos antes de mergear.
- El texto del aviso de privacidad (feat-024) no pasó revisión jurídica: conviene revisarlo antes de publicar.
- `./init.sh` avisa que `.claude/skills` es una carpeta real en este checkout; no falla la verificación.

## Decisiones (Decisions Made)

- **Encabezados bilingües**: el contenido va en español; los títulos llevan el término en inglés entre paréntesis
  para que el validador de la skill los reconozca.
- **Skills en `.agents/skills/` y `.claude/skills` como enlace a esa carpeta**: un solo lugar para todos los agentes y
  ningún archivo repetido. Se enlaza `.claude/skills` y no `.claude` entero, porque ahí también van settings y hooks
  propios de Claude Code. El enlace no se commitea: git en Windows sigue el junction y duplicaría los archivos, y un
  symlink versionado se baja como texto con `core.symlinks=false`. Probado: `npx skills add ... -a claude-code` con
  el enlace puesto deja la skill intacta.
- **`npm ci` condicional en `init.sh`**: solo si falta `node_modules` o cambió `package-lock.json`, para no reinstalar en cada sesión.
- **PRs apiladas con merge commit, de abajo hacia arriba**: mergear la punta de la cadena de CI directo contra `main`
  daba conflicto en `syncDb.js`; en orden, ninguno.
- **Aceptación del aviso por navegador, no por usuario**: el público no tiene cuenta, así que se guarda en
  `localStorage` con versión. El contacto del aviso son los issues del repositorio, sin email público.

## Evidencia (Evidence of Completion)

- feat-004 y feat-005: ver `evidence` en `feature_list.json`.
- PR #23: `./init.sh` pasa (0 errores de lint, 32 tests, build con Vite 8.3.8); CI, Deploy y Seguridad en verde.
- feat-024: ver `evidence` en `feature_list.json` (incluye prueba funcional en Chrome headless y medidas de layout
  en celu y escritorio).
- feat-025: ver `evidence` en `feature_list.json` (migración 0006 verificada por API, prueba manual en local y
  `./init.sh` con 50 tests).
- feat-026: ver `evidence` en `feature_list.json` (calendario agrupado en 10 jornadas, Jornada 02 ACTUAL y empate
  forzado con badge, probado en 1440x900 y 390x844; aprobado por el usuario).
- feat-034: ver `evidence` en `feature_list.json` (prueba con datos mock en Chrome headless a 390x844 y 1440x900 y
  `./init.sh` con 91 tests).

## Notas para la próxima sesión (Notes for Next Session)

- feat-034 queda implementada y verificada en `feature/planilla-pantalla-completa`; no se abrió PR porque el usuario
  lo pidió así. Antes de mergear, falta la pasada visual en celu real si se quiere (ya se probó a 390x844).
- La cancha horizontal (defensa/ataque, solo equipo seleccionado) es la etapa siguiente, fuera de feat-034.
- Configuración diferida: feat-032 (Auth de Supabase) y feat-033 (secrets de Dependabot). No hay cambios de código
  pendientes por ese lado; se hacen desde el panel y desde GitHub.
- En Windows, después de que entró Prettier: `git add --renormalize .` si `format:check` marca archivos que no tocaste.
