#!/bin/bash
# Verificación estándar de Estadistik.
# Correr al arrancar cada sesión y antes de dar una tarea por terminada o pedir revisión.
# En Windows: desde Git Bash (`./init.sh` o `bash init.sh`).
set -euo pipefail
cd "$(dirname "$0")"

echo "=== Estadistik: verificación ==="

# 0) Hooks de Git: protege main contra pushes directos cuando el repo tiene .git
if [ -d .git ] && [ -d .githooks ]; then
  git config core.hooksPath .githooks || true
fi

# 1) Skills: viven en .agents/skills/ (OpenCode, Antigravity, Codex, etc. las leen ahí).
#    Claude Code solo lee .claude/skills/: esa carpeta es un enlace local a .agents/skills/
#    (junction en Windows, symlink en Mac/Linux). No se versiona: ver .gitignore.
if [ -L .claude/skills ] && [ ! -d .claude/skills ]; then
  rm -f .claude/skills   # enlace roto (por ejemplo, se movió la carpeta del repo): se recrea
fi
if [ ! -d .agents/skills ] || [ -L .claude/skills ]; then
  :   # no hay skills o el enlace ya existe
elif [ -e .claude/skills ]; then
  echo "AVISO: .claude/skills es una carpeta real: mové sus skills a .agents/skills/, borrala y volvé a correr ./init.sh."
else
  mkdir -p .claude
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*)
      # Junction: no requiere permisos de administrador ni modo desarrollador.
      MSYS_NO_PATHCONV=1 cmd /c mklink /J "$(cygpath -w "$PWD/.claude/skills")" "$(cygpath -w "$PWD/.agents/skills")" >/dev/null ;;
    *)
      ln -s ../.agents/skills .claude/skills ;;
  esac && echo "Enlace creado: .claude/skills -> .agents/skills" \
       || echo "AVISO: no se pudo crear .claude/skills -> .agents/skills: Claude Code no va a ver las skills."
fi

# 2) Dependencias: npm ci solo si falta node_modules o cambió el lockfile.
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "=== npm ci ==="
  npm ci --no-audit --no-fund || {
    echo "ERROR: falló npm ci. En Windows, cerrá 'npm run dev' (bloquea esbuild.exe) y reintentá."
    exit 1
  }
else
  echo "=== Dependencias al día (se saltea npm ci) ==="
fi

# 3) Variables de entorno: el build no las necesita, pero la app sí.
if [ ! -f .env ]; then
  echo "AVISO: falta .env (VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY): 'npm run dev' no va a conectar con Supabase."
fi

# 4) Los mismos chequeos que el CI (.github/workflows/ci.yml), en el mismo orden.
echo "=== npm run format:check ==="
npm run format:check || {
  echo "Formato: corré 'npm run format'. En Windows, si marca archivos que no tocaste: git add --renormalize ."
  exit 1
}

echo "=== npm run lint ==="
npm run lint

echo "=== npm test ==="
npm test

echo "=== npm run build ==="
npm run build

echo "=== Verificación OK ==="
echo ""
echo "Próximos pasos (Next steps):"
echo "1. Leer feature_list.json y progress.md"
echo "2. Tomar UNA tarea not-started cuyas dependencias estén en done"
echo "3. Implementar solo esa tarea, en su propia rama"
echo "4. Volver a correr ./init.sh antes de darla por terminada"
