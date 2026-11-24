# Progreso de sesiones

Estado actual del trabajo. Se actualiza al cerrar cada sesión (ver "Cierre de sesión" en `AGENTS.md`).
El backlog completo está en `feature_list.json`.

## Estado actual (Current State)

**Última actualización (Last Updated):** 2026-11-24
**Tarea activa:** ninguna (revisión de las PRs de Dependabot: #20, #21 y este PR abiertos)
**Rama:** `main`

### Hecho (What's Done)

- CI en `main` (PRs #10, #11, #13): Prettier, ESLint, Vitest (32 tests), auditoría de dependencias, Gitleaks y
  deploy a Vercel desde GitHub Actions.
- Deploy colgado en "Building…": la CLI de Vercel mandaba el autor del commit del checkout (en un PR, quien lo
  abrió) y Vercel bloqueaba el deploy por no ser miembro del equipo. Se corrigió borrando `.git` antes de la CLI.
  Verificado: previews y producción terminan en ~50 s; https://estadistik.vercel.app responde HTTP 200.
- `App.jsx` modularizado (PRs #14, #15 y #16).
- Harness (PR #17): `AGENTS.md`, `feature_list.json`, `init.sh` con los mismos chequeos que el CI, skills en
  `.agents/skills/` con `.claude/skills` como enlace local.
- Dependabot: se revisaron las PR #18 (actions) y #19 (npm). La #19 se cerró (no instalaba: ERESOLVE de ESLint 10
  contra `eslint-plugin-react`) y se reemplazó por #20 (supabase-js + lucide-react) y #21 (React 19 + Vite 8).
  Este PR deja `feat-022` como bloqueada y agrega los `ignore` de majors en `dependabot.yml`.

### Próximo (What's Next)

1. Revisar y mergear #20 y #21 (apiladas: de #20 a #21, con merge commit). Con #21, QA manual en celu y escritorio
   con React 19 y Vite 8: login, partido en vivo, planilla, posiciones.
2. Cargar los secrets de Dependabot (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) para que el preview
   deje de fallar en los PRs de Dependabot; después mergear #18.
3. Bugs de mayor impacto: feat-006 (guardado bloqueado) y feat-007 (renombrar liga).
4. feat-021: test de `COLUMNS` contra las migraciones.

## Bloqueos / riesgos (Blockers / Risks)

- feat-016 bloqueada: el código de la Edge Function `manage-organizers` solo está en Supabase.
- feat-022 bloqueada: ESLint 10 no instala mientras `eslint-plugin-react` no publique soporte (ver `dependabot.yml`).
- Los PRs de Dependabot dejan `Preview` en rojo: los workflows disparados por Dependabot no leen los secrets de
  Actions; hay que repetirlos en Settings → Secrets and variables → Dependabot.
- Las migraciones no se pueden probar localmente (no hay Supabase CLI configurado).
- La protección de rama de `main` (checks obligatorios) la tiene que activar el dueño del repo.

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

## Evidencia (Evidence of Completion)

- feat-004 y feat-005: ver `evidence` en `feature_list.json`.

## Notas para la próxima sesión (Notes for Next Session)

- En Windows, después de que entró Prettier: `git add --renormalize .` si `format:check` marca archivos que no tocaste.
