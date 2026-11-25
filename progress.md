# Progreso de sesiones

Estado actual del trabajo. Se actualiza al cerrar cada sesión (ver "Cierre de sesión" en `AGENTS.md`).
El backlog completo está en `feature_list.json`.

## Estado actual (Current State)

**Última actualización (Last Updated):** 2026-11-24
**Tarea activa:** feat-025 terminada (pendiente de PR y merge)
**Rama:** `feature/modo-claro-oscuro`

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
  contra `eslint-plugin-react`) y se reemplazó por #20 (supabase-js + lucide-react) y #23 (React 19 + Vite 8 +
  plugin-react 6). En #23 se dejó `eslint-plugin-react-hooks` en 5.2.0: la 7 activa `react-hooks/set-state-in-effect`
  y da 10 errores en efectos existentes (queda como feat-023); Dependabot ignora ese major. CI, Deploy y Seguridad
  en verde.
- Aviso de privacidad (feat-024): pantalla bloqueante luego del splash, con qué datos se publican, cuentas de
  organizador, terceros, almacenamiento local, menores y derechos de la Ley 25.326. Aceptación versionada en
  `localStorage`; se puede releer desde el pie de Inicio, el menú móvil y el header de escritorio. PR #24 mergeado.
- Modo claro/oscuro (feat-025): tokens de color en `index.css` y constantes que resuelven a `var(--...)`, con
  el tema inicial desde `prefers-color-scheme` y el cambio manual en `localStorage`. Toggle en header de escritorio
  y menú móvil. Script en `index.html` aplica el tema antes del render para evitar el flash. Los textos blancos
  pasaron a `TEXT` en superficies del tema y `PRIMARY_TEXT` sobre fondos de color: en claro no queda ninguno.
  En estadísticas, el hueco de la grilla usa un relleno con el fondo del tema; los dorsales quedan oscuros fuera de
  la planilla y con el color de equipo A/B dentro; las estadísticas de planilla y vivo usan `TEXT`.
  En claro `--accent-text` resuelve a `--text-main` (#09090B) para que ningún texto quede en verde sobre fondo claro
  (el `CAMBIOS 4/8` de la planilla era el ejemplo); el modo oscuro conserva #CCFF00.

### Próximo (What's Next)

1. Abrir el PR de `feature/modo-claro-oscuro` (feat-025) y mergearlo.
2. Pedir revisión del texto legal del aviso de privacidad (feat-024, ya en `main`).
3. Hacer QA manual en celu y escritorio con React 19 y Vite 8: login, partido en vivo, planilla, posiciones.
4. Cargar los secrets de Dependabot (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) para que el preview
   deje de fallar en los PRs de Dependabot; después mergear #18.
5. Bugs de mayor impacto: feat-006 (guardado bloqueado) y feat-007 (renombrar liga).
6. feat-021: test de `COLUMNS` contra las migraciones.

## Bloqueos / riesgos (Blockers / Risks)

- feat-016 bloqueada: el código de la Edge Function `manage-organizers` solo está en Supabase.
- feat-022 bloqueada: ESLint 10 no instala mientras `eslint-plugin-react` no publique soporte (ver `dependabot.yml`).
- feat-023 pendiente: `eslint-plugin-react-hooks` 7 marca 10 `setState` dentro de `useEffect`; hay que refactorizar
  esos efectos antes de subir el plugin.
- Los PRs de Dependabot dejan `Preview` en rojo: los workflows disparados por Dependabot no leen los secrets de
  Actions; hay que repetirlos en Settings → Secrets and variables → Dependabot.
- Las migraciones no se pueden probar localmente (no hay Supabase CLI configurado).
- La protección de rama de `main` (checks obligatorios) la tiene que activar el dueño del repo.
- El texto del aviso de privacidad (feat-024) no pasó revisión jurídica: conviene revisarlo antes de publicar.
- Modo claro (feat-025): el faint `#71717A` da 4.38:1 (por debajo de AA) y se mantiene a pedido del usuario. El
  acento `#B4E600` ya no se usa como texto en claro (1.34:1): `--accent-text` resuelve a `--text-main` y el verde
  queda solo en fondos/acentos visuales.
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
- **Tema con tokens CSS, no constantes JS por tema**: las constantes resuelven a `var(--...)` y `:root[data-theme]`
  define cada paleta; así el toggle no necesita re-render ni tocar cada componente. Preferencia manual en
  `localStorage` y `prefers-color-scheme` por defecto.
- **Paleta del modo claro según el usuario**: usa los hex provistos para fondos y acentos visuales; el acento como
  texto se descartó en claro a pedido del usuario (el `CAMBIOS 4/8` en verde era ilegible) y ahora resuelve a
  `--text-main`. El faint #71717A se mantiene aunque quede por debajo de AA.

## Evidencia (Evidence of Completion)

- feat-004 y feat-005: ver `evidence` en `feature_list.json`.
- PR #23: `./init.sh` pasa (0 errores de lint, 32 tests, build con Vite 8.3.8); CI, Deploy y Seguridad en verde.
- feat-024: ver `evidence` en `feature_list.json` (incluye prueba funcional en Chrome headless y medidas de layout
  en celu y escritorio).
- feat-025: ver `evidence` en `feature_list.json` (vista previa con `npm run dev`, toggle desktop/móvil, persistencia
  tras recarga y decisión de contraste).

## Notas para la próxima sesión (Notes for Next Session)

- En Windows, después de que entró Prettier: `git add --renormalize .` si `format:check` marca archivos que no tocaste.
