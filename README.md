<div align="center">

# Estadistik

### A WEB APP for organizing a Korfball League

### Estadísticas, partidos y equipos de la liga, en una web que se ve bien en el celu y en la compu.

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

[Ver la web](#) · [Reportar un problema](../../issues)

</div>

---

## ✨ ¿Qué es?

Una web para llevar el día a día de una liga de korfball: quién juega con quién, cómo salieron los partidos y cómo rinde cada jugador. **Cualquiera puede mirar** los resultados y las estadísticas; **solo los organizadores y planilleros** pueden cargar y editar datos, con su usuario y contraseña.

> 📸 _Acá va una captura de la web. Subila a una carpeta `docs/` y reemplazá esta línea por `![Captura](docs/captura.png)`._

## 🚀 Funciones

|                        |                                                                  |
| ---------------------- | ---------------------------------------------------------------- |
| 🏠 **Inicio**          | Resumen de la liga, partidos en vivo y últimos resultados        |
| 📅 **Partidos**        | Historial con resultado, fecha, hora y lugar; alta y edición     |
| ⏱️ **Partido en vivo** | Reloj por tiempos, planilla y minuto a minuto                    |
| 👥 **Equipos**         | Equipos y planteles con número de camiseta                       |
| 📊 **Estadísticas**    | Puntos, asistencias, rebotes, tiros, robos, pérdidas y más       |
| 🏆 **Ligas**           | Varias ligas dentro de la misma web, cada una con su organizador |
| 🗺️ **Fixture y Copa**  | Generación de fechas, posiciones y llaves de copa                |
| 🔐 **Usuarios**        | El admin gestiona organizadores y planilleros desde la web       |

## 🧱 Stack

| Capa                  | Tecnología                           |
| --------------------- | ------------------------------------ |
| Interfaz              | React 19 + Tailwind CSS 4            |
| Empaquetado           | Vite 8                               |
| Base de datos y login | Supabase (Postgres + Auth + RLS)     |
| Tests                 | Vitest                               |
| Hosting               | Vercel (deploy desde GitHub Actions) |

## 🛠️ Puesta en marcha

**Requisitos:** Node.js 24 (ver `.nvmrc`) y una cuenta gratuita de [Supabase](https://supabase.com).

### 1. Clonar e instalar

```bash
git clone https://github.com/USUARIO/REPO.git
cd REPO
npm install
```

### 2. Crear la base de datos

En tu proyecto de Supabase, abrí **SQL Editor** y ejecutá las migraciones de
[`supabase/migrations/`](supabase/migrations/) **en orden**, de `0001` a `0012`:

| Migración                                    | Qué agrega                                            |
| -------------------------------------------- | ----------------------------------------------------- |
| `0001_schema.sql`                            | Tablas, `is_organizer()` y políticas base             |
| `0002_primer_organizador.sql`                | Da de alta al admin en `organizers`                   |
| `0003_dorsales.sql`                          | Dorsales de jugadores                                 |
| `0004_columnas_faltantes.sql`                | Columnas que faltaban en tablas existentes            |
| `0005_rls_por_rol.sql`                       | Políticas por rol (planillero / organizador / admin)  |
| `0006_tiempos_y_minutos.sql`                 | Reloj por tiempos y minuto a minuto                   |
| `0007_jornadas_torneo.sql`                   | Ronda, fase, zona y etapa                             |
| `0008_fix_ronda_jornadas.sql`                | Corrección de las jornadas                            |
| `0009_admin_acceso_total.sql`                | `is_organizer()` incluye al admin                     |
| `0010_fix_organizador_id_uuid.sql`           | `leagues.organizador_id` como `uuid`                  |
| `0011_restaurar_is_organizer.sql`            | Recrea `is_organizer()` si falta                      |
| `0012_partidos_finalizados_y_dueno_liga.sql` | Bloquea editar finalizados y cambiar el dueño de liga |

Todas son idempotentes cuando se pueden volver a correr.

### 3. Crear el usuario admin

1. **Authentication → Users → Add user**: cargá email y contraseña.
2. El admin se reconoce por el email de `ADMIN_EMAIL` en
   [`src/lib/constants.js`](src/lib/constants.js). Si usás otro email, cambialo ahí **y** en
   [`0002_primer_organizador.sql`](supabase/migrations/0002_primer_organizador.sql) antes de ejecutarla.
3. Recomendado: en **Authentication → Sign In / Providers → Email**, desactivá el alta de nuevos usuarios.

### 4. Variables de entorno

Copiá el archivo de ejemplo y completalo con la URL y la _publishable key_ de tu proyecto (**Settings → API Keys**):

```bash
cp .env.example .env      # en Windows: copy .env.example .env
```

```env
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

### 5. Correr en local

```bash
npm run dev
```

Abrí la dirección que muestra la terminal (normalmente `http://localhost:5173`).

### 6. Verificar antes de commitear

```bash
./init.sh
```

Corre lo mismo que el CI: enlaza las skills, instala si cambió el lockfile, formato, lint, tests y build.
En Windows, ejecutalo desde **Git Bash**.

## ☁️ Publicar

El deploy lo hace GitHub Actions con el token del dueño del proyecto (la integración Git de Vercel está apagada
en `vercel.json`):

1. Subí el repo a GitHub.
2. En Vercel, creá el proyecto y cargá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en **Environment Variables**.
3. En GitHub, cargá los secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` y `VERCEL_PROJECT_ID`.
4. Cada PR genera un **preview**; `main` va a **producción** solo si el workflow `CI` pasó.

## ✅ Calidad

| Workflow    | Qué corre                                         |
| ----------- | ------------------------------------------------- |
| `CI`        | Prettier, ESLint, tests de Vitest y build de Vite |
| `Seguridad` | `npm audit` de producción y Gitleaks              |
| `Deploy`    | Preview por PR y producción desde `main`          |

## 🔒 Seguridad

- **Lectura pública, escritura restringida.** Las reglas viven en la base de datos (Row Level Security), no solo en
  la pantalla: solo los usuarios de `organizers` pueden modificar datos.
- **Roles:** el `admin` (por email) puede todo; el `organizador` gestiona su liga; el `planillero` carga partidos y
  planilla. Todo permiso se valida también en SQL.
- La _publishable key_ es pública por diseño. La **secret key** de Supabase **nunca** se usa en este proyecto ni se
  sube al repo.
- El archivo `.env` está en el `.gitignore`.

## 🗂️ Estructura

```
├── src/
│   ├── main.jsx           # Punto de entrada
│   ├── Root.jsx           # Login y rol
│   ├── App.jsx            # Estado global, navegación y guardado
│   ├── views/             # Vistas completas (Match, Matches, Leagues, Stats, ...)
│   ├── components/        # Piezas reutilizables (TopNav, modales, TournamentView)
│   └── lib/               # Lógica sin UI (helpers, formatters, syncDb, useAuth, RLS)
├── supabase/
│   ├── migrations/        # Esquema SQL, RLS y datos (fuente de verdad)
│   └── functions/         # Edge Functions (manage-organizers)
├── docs/                  # Informes y documentación
├── .github/workflows/     # CI, Seguridad y Deploy
├── init.sh                # Verificación completa (igual al CI)
└── index.html
```

## 🤝 Contribuir

Ideas y mejoras son bienvenidas: abrí un _issue_ o mandá un _pull request_. Antes de pedir revisión, corré
`./init.sh` y probá los cambios en celu y en escritorio.

---

<div align="center">

Hecho con ❤️ para la comunidad del korfball 🧉

</div>
