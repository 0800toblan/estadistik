<div align="center">

# Estadistik

### A WEB APP for organizing a Korfball League

### Estadísticas, partidos, planilla en vivo, firmas digitales y equipos de la liga, en una web pensada para el celu y la compu.

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

[Ver la web](#) · [Reportar un problema](../../issues)

</div>

---

## ✨ ¿Qué es?

Una aplicación web para gestionar el día a día de una liga de korfball: fixture, partidos en vivo con cancha interactiva y cronómetro sincronizado, firmas digitales, tablas de posiciones y estadísticas. **Cualquiera puede consultar** los resultados y estadísticas públicas; **solo organizadores, administradores y planilleros** (o accesos QR temporales) pueden cargar y editar datos.

> 📸 _Acá va una captura de la web. Subila a una carpeta `docs/` y reemplazá esta línea por `![Captura](docs/captura.png)`._

## 🚀 Funciones

|                          |                                                                                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| 🏠 **Inicio**            | Resumen de la liga, partidos en vivo, últimos resultados y accesos rápidos                                             |
| 📅 **Partidos**          | Listado agrupado por próxima fecha, historial, filtros por equipo/estado, vista compacta, alta y edición               |
| ⏱️ **Partido en vivo**   | Cancha interactiva 40×20m, reloj neto sincronizado por tiempos, pantalla completa, minuto a minuto y vista TV (`?tv=`) |
| 🛠️ **Modo En Revisión**  | Al reabrir un partido finalizado se ajustan estadísticas por lista (Varón/Mujer) sin ensuciar las incidencias          |
| ✍️ **Firmas digitales**  | Vista exclusiva para organizador/admin con acceso autenticado a la app de firmas/A4 y firmas previas de autoridades    |
| 📱 **Accesos por QR**    | QRs para mesa (1, 2 o 3 operadores en tiempo real: mesa, local, visitante, reloj) y QRs de firmas por equipo           |
| 👥 **Equipos**           | Equipos, planteles con dorsal/género y director técnico asignado                                                       |
| 📊 **Estadísticas**      | Puntos, tiros, asistencias, rebotes, robos, pérdidas, faltas, tarjetas, MVPs y valoración                              |
| 🎨 **Flyers PNG**        | Generación de placas descargables con resultados, Tops, MVP, Matchday y código QR integrado                            |
| 🏆 **Ligas**             | Varias ligas en la misma web, cada una con su organizador responsable                                                  |
| 🗺️ **Fixture y Copa**    | Generación automática de jornadas, posiciones y llaves de copa                                                         |
| 🔐 **Usuarios**          | Panel de administración para gestionar cuentas de organizadores y planilleros                                          |
| 🌗 **Tema y privacidad** | Alternancia de tema oscuro/claro, menú hamburguesa unificado y aviso de privacidad                                     |

## 🧱 Stack

| Capa                   | Tecnología                                                   |
| ---------------------- | ------------------------------------------------------------ |
| Interfaz               | React 19 + Tailwind CSS 4                                    |
| Empaquetado            | Vite 8                                                       |
| Base de datos y acceso | Supabase (Postgres + Auth + RLS + Realtime + Edge Functions) |
| Tests                  | Vitest                                                       |
| Hosting                | Vercel (deploy desde GitHub Actions)                         |

## 🛠️ Puesta en marcha

**Requisitos:** Node.js 24 (ver `.nvmrc`) y un proyecto de [Supabase](https://supabase.com).

### 1. Clonar e instalar

```bash
git clone https://github.com/USUARIO/REPO.git
cd REPO
npm install
```

### 2. Crear la base de datos

En tu proyecto de Supabase, abrí **SQL Editor** y ejecutá las migraciones de
[`supabase/migrations/`](supabase/migrations/) **en orden numérico** (`0001` a `0028` en esta rama):

| Migración                                    | Qué agrega                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| `0001_schema.sql`                            | Tablas base, `is_organizer()` y políticas iniciales                     |
| `0002_primer_organizador.sql`                | Da de alta al administrador inicial en `organizers`                     |
| `0003_dorsales.sql`                          | Dorsales de jugadores                                                   |
| `0004_columnas_faltantes.sql`                | Estado `pendiente`, cambios, reloj neto y columnas de `stats`/`players` |
| `0005_rls_por_rol.sql`                       | Políticas por rol (`planillero` / `organizador` / `admin`)              |
| `0006_tiempos_y_minutos.sql`                 | Reloj por tiempos (1T/2T) y minutos (tiempos muertos)                   |
| `0007_jornadas_torneo.sql`                   | Ronda, fase, zona y etapa en partidos                                   |
| `0008_fix_ronda_jornadas.sql`                | Corrección de numeración de jornadas                                    |
| `0009_admin_acceso_total.sql`                | `is_organizer()` incluye al admin                                       |
| `0010_fix_organizador_id_uuid.sql`           | `leagues.organizador_id` como `uuid`                                    |
| `0011_restaurar_is_organizer.sql`            | Recrea `is_organizer()` si falta                                        |
| `0012_partidos_finalizados_y_dueno_liga.sql` | Bloquea editar finalizados y protege el dueño de liga                   |
| `0013_timer_en_vivo.sql`                     | Estado y comando RPC del reloj en vivo                                  |
| `0014_timer_etapas_restante.sql`             | Tiempo restante por etapa del reloj                                     |
| `0015_timer_sync_completo.sql`               | Sincronización completa de etapas del cronómetro                        |
| `0016_reset_estadisticas_partido.sql`        | RPC para restablecer estadísticas de un partido                         |
| `0017_planillero_partido.sql`                | Registro de planillero(s) por partido                                   |
| `0018_hardening_timer.sql`                   | Validaciones y endurecimiento del reloj en vivo                         |
| `0019_fix_second_half_base.sql`              | Ajuste de base de tiempo al iniciar el 2do tiempo                       |
| `0020_firmas_planillas.sql`                  | Tablas `match_roster` y `match_signatures` con RLS                      |
| `0021_catalogo_autoridades.sql`              | Catálogo reutilizable de entrenadores, árbitros y planilleros           |
| `0022_entrenador_equipo.sql`                 | Entrenador asignado por equipo (`teams.entrenador_nombre`)              |
| `0023_qr_match_access.sql`                   | Tokens QR de partido (`match_access_tokens`) y RLS por scope            |
| `0024_hardening_qr_security.sql`             | Restringe gestión QR al organizador de liga y bloquea mutar fixture     |
| `0025_allow_fin_previa_timer_etapa.sql`      | Permite `'FIN'` y `'PREVIA'` en `matches_timer_etapa_check`             |
| `0026_qr_team_signatures.sql`                | QRs de firmas por equipo (`firmas_local` / `firmas_visitante`)          |
| `0027_estado_en_revision.sql`                | Estado `en_revision` y columna `revision_cambios` para ajustes          |
| `0028_confirm_team_qr_signatures.sql`        | RPC `confirm_and_revoke_team_qr()` para cierre automático del QR        |

Las migraciones son idempotentes cuando se pueden volver a correr.

### 3. Edge Functions de Supabase

En [`supabase/functions/`](supabase/functions/) viven las funciones de servidor:

| Función             | Para qué sirve                                                                       |
| ------------------- | ------------------------------------------------------------------------------------ |
| `manage-organizers` | Alta, listado, reseteo de clave y baja de cuentas (solo admin)                       |
| `redeem-match-qr`   | Canjea un token QR vigente por una sesión efímera limitada al scope y partido        |
| `planillas-sso`     | Genera un token OTP de un solo uso para autenticación de organizador/admin en firmas |

Variables requeridas en el entorno de Edge Functions de Supabase (configurarlas como secrets en el panel, **nunca** subirlas al repo): `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`.

### 4. Crear el usuario admin

1. En **Authentication → Users → Add user**, creá la cuenta del administrador.
2. Asignale `rol = 'admin'` en `public.organizers` desde el SQL Editor de Supabase (el rol se valida en SQL vía `public.is_admin()` desde `0029_admin_por_rol.sql` y en la UI con `isAdminRole`, sin emails fijos en el código).
3. Recomendado: en **Authentication → Sign In / Providers → Email**, desactivá el registro público de usuarios y activá MFA/2FA.

### 5. Variables de entorno

Copiá el archivo de ejemplo y completalo con los datos de tu proyecto (**Settings → API Keys**):

```bash
cp .env.example .env      # en Windows: copy .env.example .env
```

```env
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
# Opcional: URL de la app complementaria de firmas digitales
# VITE_PLANILLAS_URL=https://TU-APP-PLANILLAS.ejemplo.com
```

### 6. Correr en local

```bash
npm run dev
```

Por defecto se levanta en `http://localhost:5174`. En el ecosistema local de **Proyecto Estadistik** convive con:

- Cronómetro independiente (`KORFBALL TIMER`): `http://localhost:5173`
- Web principal (`korfball-liga-web`): `http://localhost:5174`
- Firmas digitales e impresión A4 (`korfball-planillas`): `http://localhost:5175`

### 7. Verificar antes de commitear

```bash
./init.sh
```

Corre lo mismo que el CI: enlaza las skills, instala si cambió el lockfile, formato, lint, tests y build.
En Windows, ejecutalo desde **Git Bash**.

## ☁️ Publicar

El deploy lo ejecuta GitHub Actions (la integración Git automática de Vercel está apagada en `vercel.json`):

1. Subí el repositorio a GitHub.
2. En Vercel, creá el proyecto y cargá `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (y opcionalmente `VITE_PLANILLAS_URL`) en **Environment Variables**.
3. En GitHub, cargá los secrets de deploy (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
4. Cada PR genera un **preview**; `main` se publica en **producción** solo si el workflow `CI` pasó.

## ✅ Calidad

| Workflow    | Qué corre                                         |
| ----------- | ------------------------------------------------- |
| `CI`        | Prettier, ESLint, tests de Vitest y build de Vite |
| `Seguridad` | `npm audit` de producción y Gitleaks              |
| `Deploy`    | Preview por PR y producción desde `main`          |

## 🔒 Seguridad

- **Lectura pública, escritura restringida por RLS.** Todos los permisos se validan en Postgres (Row Level Security), no solo en la interfaz.
- **Roles:**
  - `admin`: acceso completo y gestión de usuarios.
  - `organizador`: gestiona sus ligas, reabre partidos (`en_revision`), accede a la vista **Firmas** y genera/da de baja QRs de firmas por equipo.
  - `planillero`: carga estadísticas y planilla en partidos habilitados.
  - **Sesiones QR**: acceso temporal limitado al partido y scope asignado (`full`, `mesa`, `local`, `visitante`, `reloj`, `firmas_local`, `firmas_visitante`). Los QRs de firmas por equipo se dan de baja automáticamente cuando el equipo confirma sus firmas (o manualmente por organizador/admin).
- **Sin secretos en el cliente.** La _publishable/anon key_ de Supabase es pública por diseño; la `SERVICE_ROLE_KEY`, tokens de Vercel y cualquier credencial privada **nunca** se suben al repositorio ni al frontend.
- El archivo `.env` está excluido en `.gitignore`.

## 🗂️ Estructura

```
├── src/
│   ├── main.jsx           # Punto de entrada
│   ├── Root.jsx           # Login, tema y resolución de rol
│   ├── App.jsx            # Estado global, navegación y guardado
│   ├── views/             # Vistas (Home, Matches, Match, Signatures, Teams, Stats, Flyers, ...)
│   ├── components/        # Componentes reutilizables (TopNav, MatchQrModal, TeamSignatureQrModal, RevisionMatchPanel, ...)
│   └── lib/               # Lógica pura y utilidades (syncDb, useAuth, qrMatchAccess, officialsCatalog, flyers, ...)
├── supabase/
│   ├── migrations/        # Esquema SQL, RLS y RPCs (fuente de verdad)
│   └── functions/         # Edge Functions (manage-organizers, redeem-match-qr, planillas-sso)
├── docs/                  # Informes y documentación
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/         # CI, Seguridad y Deploy
├── init.sh                # Verificación completa (igual al CI)
└── index.html
```

## 🤝 Contribuir

1. Creá una rama desde `main` (`feature/<desc>`, `fix/<desc>`, `chore/<desc>`, `docs/<desc>`).
2. Corré `./init.sh` y probá los cambios en celular (DevTools) y en escritorio.
3. Abrí el PR siguiendo [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) (`Qué cambia`, `Por qué`, `RLS, roles y migraciones`, `Cómo probarlo`, `Verificación`).
4. En Windows/PowerShell, usá siempre `gh ... --body-file <archivo.md>` en UTF-8 para evitar que los backticks corrompan el Markdown.

---

<div align="center">

Hecho con ❤️ para la comunidad del korfball 🧉

</div>
