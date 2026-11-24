# Estadistik — reglas para agentes y colaboradores

Web de una liga de korfball: ligas, equipos, jugadores, fixture, partidos en vivo, posiciones y estadísticas.
Stack: Vite 5 + React 18 + Tailwind v4 + Supabase (auth, Postgres, RLS). Deploy en Vercel.
`CLAUDE.md` es un symlink a este archivo: editá solo `AGENTS.md`.

## Comandos

- `npm install` · `npm run dev` · `npm run build` (debe pasar antes de abrir un PR) · `npm run preview`
- `npm test` (Vitest) · `npm run lint` (ESLint) · `npm run format` (Prettier; `format:check` solo verifica).
- Node: la versión de `.nvmrc` (la misma que usa el CI).
- Variables: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env` (nunca se sube; documentar en `.env.example`).

## Arquitectura

- `src/main.jsx` → `src/Root.jsx` (login y rol) → `src/App.jsx` (estado global, navegación y vistas aún no extraídas).
- `src/views/`: vistas completas (Leagues, Standings, UsersAdmin). Toda vista nueva va acá, no en `App.jsx`.
- `src/components/`: piezas reutilizables (BackBar, CommonModals, TournamentView).
- `src/lib/`: lógica sin UI: `constants.js` (paleta, `STAT_FIELDS`, `ACCIONES`), `formatters.js`,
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
- Roles: super-admin (`isSuperAdmin` en `constants.js`), `organizador` (gestiona su liga vía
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
- Descripción del PR: qué cambia, por qué, cómo probarlo, capturas si toca UI, y migraciones a aplicar.
- Antes de pedir revisión: `npm run build` pasa, probado en celu (DevTools) y en escritorio, sin `console.log` sueltos.
- CI (GitHub Actions): todo PR debe pasar `CI` (formato, lint, tests, build) y `Seguridad` (`npm audit` de
  producción y Gitleaks). No se mergea en rojo. Lógica nueva en `src/lib/` → test `*.test.js` al lado.
- Dependabot abre como mucho un PR mensual agrupado: revisar que el CI pase y mergear con squash.
- Deploy: lo hace GitHub Actions (`deploy.yml`) con el token del dueño de Vercel, no la integración Git de
  Vercel (apagada en `vercel.json`). Producción sale solo si `CI` pasó en `main`; cada PR tiene su preview
  (URL en el resumen del job). Las variables de entorno se siguen cargando en el panel de Vercel.
  El workflow borra `.git` antes de usar la CLI: si no, Vercel bloquea el deploy cuando el autor del commit no
  es miembro del equipo y el job queda colgado en "Building…".
- Merge con squash; borrar la rama después. Las migraciones se aplican en Supabase al mergear.

## Pendiente (en este orden)

1. Migraciones faltantes: columnas y tabla que el código usa y el repo no crea (`leagues.organizador_id`,
   `players.sexo`, `matches.cambios_a/b`, `matches.hora_inicio_real`, estado `pendiente`, `stats.en_cancha/zona/
free_pass/penales/amarillas/rojas`, `organizers.rol`, tabla `match_events`).
2. Persistir `hora_inicio_real` (falta en `COLUMNS.matches`).
3. RLS por rol: hoy un planillero puede escribir todo lo que puede un organizador.
4. Terminar de ocultar acciones de edición sin permisos y de modularizar `App.jsx`.
5. Pasar estilos inline a Tailwind.
6. Opcional: Supabase Realtime para ver cambios de otros organizadores al instante.
