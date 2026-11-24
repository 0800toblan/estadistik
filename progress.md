# Progreso de sesiones

Estado actual del trabajo. Se actualiza al cerrar cada sesión (ver "Cierre de sesión" en `AGENTS.md`).
El backlog completo está en `feature_list.json`.

## Estado actual (Current State)

**Última actualización (Last Updated):** 2026-11-24
**Tarea activa:** feat-004 — Harness inicial para agentes (terminada; en revisión en el PR de `chore/harness-inicial`)
**Rama:** `chore/harness-inicial`

### Hecho (What's Done)

- Skill `harness-creator` instalada en `.agents/skills/` (fijada en `skills-lock.json`), visible para OpenCode,
  Antigravity, Codex, etc. Claude Code la ve porque `init.sh` crea `.claude/skills` como enlace a `.agents/skills` (no se versiona).
- `AGENTS.md` con arranque, una tarea a la vez, definición de terminado y cierre de sesión.
- `feature_list.json` con el backlog real (pendientes de `AGENTS.md` + análisis del repo del 2026-11-24).
- `init.sh` (npm ci si cambió el lockfile + build), `session-handoff.md`, `.gitattributes`.
- `CLAUDE.md` pasa de symlink a `@AGENTS.md` (en Windows el symlink quedaba como texto y no cargaba las reglas).

### Próximo (What's Next)

1. Revisar y mergear el PR de feat-004. Después de mergear, cada colaborador corre `./init.sh` una vez
   para que Claude Code vea las skills.
2. feat-005: lint, pruebas y chequeo de columnas, para que `./init.sh` verifique algo más que el build.
3. Después, los bugs de mayor impacto: feat-006 (guardado bloqueado) y feat-007 (renombrar liga).

## Bloqueos / riesgos (Blockers / Risks)

- La única verificación automática es el build: no detecta variables sin definir ni regresiones de lógica (feat-005).
- feat-016 bloqueada: el código de la Edge Function `manage-organizers` solo está en Supabase.
- Las migraciones no se pueden probar localmente (no hay Supabase CLI configurado).

## Decisiones (Decisions Made)

- **Encabezados bilingües**: el contenido va en español; los títulos llevan el término en inglés entre paréntesis
  para que el validador de la skill los reconozca.
- **Skills en `.agents/skills/` y `.claude/skills` como enlace a esa carpeta**: un solo lugar para todos los agentes y
  ningún archivo repetido. Se enlaza `.claude/skills` y no `.claude` entero, porque ahí también van settings y hooks
  propios de Claude Code. El enlace no se commitea: git en Windows sigue el junction y duplicaría los archivos, y un
  symlink versionado se baja como texto con `core.symlinks=false`. Probado: `npx skills add ... -a claude-code` con
  el enlace puesto deja la skill intacta.
- **`npm ci` condicional en `init.sh`**: solo si falta `node_modules` o cambió `package-lock.json`, para no reinstalar en cada sesión.

## Evidencia (Evidence of Completion)

- feat-004: `./init.sh` pasa (con y sin reinstalar dependencias); `validate-harness.mjs` da 96/100.
  Único FAIL: "Test command documented", porque todavía no hay pruebas (feat-005).

## Notas para la próxima sesión (Notes for Next Session)

- Los números de línea en `feature_list.json` son aproximados: buscar por nombre de función.
