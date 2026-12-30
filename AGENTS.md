# Estadistik — reglas para agentes y colaboradores

Web de una liga de korfball: ligas, equipos, jugadores, fixture, partidos en vivo, posiciones y estadísticas.
Stack: Vite 6 + React 18 + Tailwind v4 + Supabase (auth, Postgres, RLS). Deploy en Vercel vía GitHub Actions.
`CLAUDE.md` solo importa este archivo (`@AGENTS.md`): editá solo `AGENTS.md`.

## Arranque de sesión (Startup Workflow)

Antes de escribir código:

1. `pwd` y `git status`: confirmar carpeta y rama. Nunca trabajar sobre `main`.
2. Leer este archivo completo.
3. Correr `./init.sh` (en Windows, desde Git Bash). Si falla, arreglar eso antes de sumar alcance.
4. Leer `feature_list.json` y `progress.md`; si existe una sesión a medias, también `session-handoff.md`.
5. `git log --oneline -5` para ver lo último que entró.

## Comandos de verificación (Verification Commands)

- `./init.sh`: verificación completa, igual que el CI (enlaza skills, instala si cambió el lockfile, formato, lint,
  tests y build). Tiene que pasar antes de cerrar una tarea.
- `npm run dev` · `npm run build` · `npm run preview`.
- `npm test` (Vitest) · `npm run lint` (ESLint) · `npm run format` (Prettier; `format:check` solo verifica).
- Node: la versión de `.nvmrc` (la misma que usa el CI).
- Variables: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env` (nunca se sube; documentar en `.env.example`).
- Auditar el harness: `node .agents/skills/harness-creator/scripts/validate-harness.mjs --target .`
- Windows: si `format:check` marca archivos que no tocaste, son finales CRLF de un checkout viejo:
  `git add --renormalize .` (o volver a clonar).

## Skills de agentes

- Viven en `.agents/skills/` y se versionan junto con `skills-lock.json`. Las leen OpenCode, Antigravity, Codex, Gemini CLI, Cursor, etc.
  Prettier y ESLint las ignoran: es código de terceros.
- Claude Code solo lee `.claude/skills/`: `./init.sh` la crea como enlace a `.agents/skills/` (junction en Windows, symlink en Mac/Linux).
  El enlace no se versiona. Nunca crear skills directo en `.claude/skills/`.
- Instalar: `npx skills add <owner/repo> --skill <nombre> -a claude-code opencode antigravity -y` (sin `--copy`).
  Revisar el contenido antes de commitearla: las skills corren con los permisos del agente.
- Quitar: `npx skills remove <nombre>`.

## Estado y alcance: una tarea a la vez (One feature at a time)

- `feature_list.json` es la fuente de verdad del backlog: `status` (`not-started`, `in-progress`, `blocked`, `done`),
  `dependencies` y `evidence`. `progress.md` guarda el estado de la sesión y el próximo paso.
- Tomar una sola tarea `not-started` con sus `dependencies` en `done` y pasarla a `in-progress`. Una tarea = una rama = un PR.
- Mantenerse en el alcance (stay in scope): no tocar archivos ajenos a la tarea. Si aparece otro problema,
  sumarlo como tarea nueva en `feature_list.json` en vez de arreglarlo de paso.

## Definición de terminado (Definition of Done)

Una tarea está terminada solo cuando:

- El comportamiento pedido está implementado y, si toca UI, probado en celu (DevTools) y en escritorio.
- `./init.sh` pasa. Lógica nueva en `src/lib/` → test `*.test.js` al lado.
- Si cambia la base: migración nueva en `supabase/migrations/` y `COLUMNS` de `syncDb.js` al día.
- La evidencia (comando y resultado, o qué se probó a mano) está en `evidence` de `feature_list.json` y la tarea pasa a `done`.
- `progress.md` está actualizado.

## Cierre de sesión (End of Session)

Antes de terminar:

1. Actualizar `progress.md` (estado, próximo paso) y `status`/`evidence` de la tarea en `feature_list.json`.
2. Si la tarea queda a medias, completar `session-handoff.md`.
3. Anotar riesgos o bloqueos.
4. Commit en la rama de la tarea (nunca en `main`) siguiendo el flujo de trabajo de abajo.
5. Dejar el repo limpio (clean) para que la próxima sesión arranque con `./init.sh`.

## Arquitectura

- `src/main.jsx` → `src/Root.jsx` (login y rol) → `src/App.jsx` (solo estado global, navegación, guardado y toasts).
- `src/views/`: vistas completas (Home, Matches, NewMatch, Match, Leagues, Standings, Teams, Stats, FixtureGenerator,
  UsersAdmin). Toda vista nueva va acá, no en `App.jsx`.
- `src/components/`: piezas reutilizables (TopNav, BackBar, CommonModals, MatchModals, TournamentView).
- `src/lib/`: lógica sin UI: `constants.js` (paleta, `STAT_FIELDS`, `ACCIONES`), `helpers.js`, `formatters.js`,
  `standings.js`, `bracketClincher.js`, `syncDb.js`, `useAuth.js`, `supabase.js`.
- `supabase/migrations/`: esquema, RLS y datos. Fuente de verdad de la base.

## Modelo de datos y sincronización

- La app mantiene en memoria `{ leagues, teams, players, matches, stats }` y la modifica solo con `commit(updater)`.
- `commit()` agrupa cambios (`SAVE_DELAY`) y `saveDiff(prev, next)` sube solo lo que cambió.
- `syncDb.js` solo persiste las columnas listadas en `COLUMNS`: una columna que no esté ahí se pierde al recargar.
- `match_events` (minuto a minuto) se lee y escribe directo con `supabase`, fuera de `commit()`.
- Estados de partido: `pendiente` → `en_curso` → `finalizado`.

## Roles y seguridad

- Lectura pública. Escritura solo para usuarios en `public.organizers` (RLS en la base, no solo en la UI).
- Roles: `admin` (`organizers.rol = 'admin'` vía `0029_admin_por_rol.sql`, chequeado con `isAdminRole` en `constants.js`), `organizador` (gestiona su liga vía
  `leagues.organizador_id`) y `planillero` (carga partidos).
- En la UI, `canEdit`, `isAdmin` e `isLigaOrganizer` llegan en `ctx`: ocultá (no solo deshabilites) lo que el usuario no puede hacer.
- La clave `anon` es pública; la seguridad la dan las políticas RLS. Todo permiso nuevo se valida también en SQL.

## Cambios en la base

- Nunca editar una migración ya aplicada: crear `supabase/migrations/NNNN_descripcion.sql` con el número siguiente.
- Migraciones idempotentes cuando se pueda (`if not exists`, `on conflict do nothing`).
- Columna nueva en una tabla sincronizada → migración + `COLUMNS` en `syncDb.js` (+ `DEFAULTS` si es `not null`).
- Métrica nueva → `STAT_FIELDS` o `EXTRA_FIELDS`/`ACCIONES` (`constants.js`) + `COLUMNS.stats` + migración.
- Cambios de RLS o de roles: explicarlos en la descripción del PR.

## Convenciones de código

- Idioma: UI, comentarios, nombres de dominio y commits en español rioplatense; APIs y librerías en inglés.
- Componentes en PascalCase, un componente principal por archivo; helpers puros en `src/lib/`.
- Colores y medidas desde `constants.js`; no hardcodear hex nuevos.
- Estilos: lo nuevo con clases de Tailwind y breakpoints (mobile first). Los estilos inline existentes se migran de a poco.
- Mobile: objetivos táctiles de al menos 44 px, `font-size` ≥ 16 px en inputs, modales como hoja inferior en celu.
- No agregar dependencias sin justificarlo en el PR.
- Al tocar `App.jsx`, preferir extraer la vista afectada a `src/views/` antes que hacerlo crecer.

## Flujo de trabajo (feature branches + PR)

- `main` siempre deployable. No se commitea directo en `main`.
- Una rama por tema, creada desde `main` actualizado:
  `feature/<desc>`, `fix/<desc>`, `refactor/<desc>`, `chore/<desc>`, `docs/<desc>` (kebab-case, corto).
- Commits chicos con Conventional Commits en español:
  `feat: tabla de goleadoras`, `fix: guardar hora_inicio_real`, `refactor: extraer MatchView`.
- PR hacia `main`, uno por tema y revisable en un rato (idealmente < 400 líneas de diff).
- Descripción del PR: seguir `.github/PULL_REQUEST_TEMPLATE.md` (`Qué cambia`, `Por qué`, `RLS, roles y migraciones`, `Cómo probarlo`, `Capturas` si toca UI y `Verificación`) y asignar los labels adecuados.
- **Windows / PowerShell:** al crear o editar PRs y comentarios con `gh`, pasar el Markdown **siempre** con `--body-file <archivo.md>` en UTF-8 (nunca `--body "..."` inline en PowerShell, porque interpreta los backticks como caracteres de escape y corrompe o trunca el texto).
- Antes de pedir revisión: `./init.sh` pasa, probado en celu (DevTools) y en escritorio, sin `console.log` sueltos.
- CI (GitHub Actions): todo PR debe pasar `CI` (formato, lint, tests, build) y `Seguridad` (`npm audit` de
  producción y Gitleaks). No se mergea en rojo.
- Dependabot abre como mucho un PR mensual agrupado: revisar que el CI pase y mergear con squash.
- Deploy: lo hace GitHub Actions (`deploy.yml`) con el token del dueño de Vercel, no la integración Git de
  Vercel (apagada en `vercel.json`). Producción sale solo si `CI` pasó en `main`; cada PR tiene su preview
  (URL en el resumen del job). Las variables de entorno se siguen cargando en el panel de Vercel.
  El workflow borra `.git` antes de usar la CLI: si no, Vercel bloquea el deploy cuando el autor del commit no
  es miembro del equipo y el job queda colgado en "Building…".
- Merge con squash; borrar la rama después. Las migraciones se aplican en Supabase al mergear.
- PRs apiladas (una con base en otra): mergear de abajo hacia arriba y con merge commit, no squash; si no,
  las de arriba arrastran conflictos ya resueltos.
