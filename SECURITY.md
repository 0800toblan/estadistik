# Política de seguridad

## Versiones soportadas

| Versión             | Soportada |
| ------------------- | --------- |
| `main` (producción) | Sí        |

## Cómo reportar una vulnerabilidad

Si encontrás un problema de seguridad en **ESTADISTIK**, **no** publiques detalles del exploit ni datos personales en un issue público.

1. Usá **Private Vulnerability Reporting** en la pestaña **Security → Advisories → Report a vulnerability** de este repositorio en GitHub.
2. Incluí:
   - Descripción clara del hallazgo y su impacto.
   - Pasos mínimos para reproducirlo (sin incluir credenciales ni datos reales de terceros).
   - Sugerencia de mitigación si la tenés.
3. Confirmaremos la recepción lo antes posible y coordinaremos el parche antes de divulgarlo.

## Alcance

- Control de acceso y políticas RLS en Supabase (`public.organizers`, `leagues`, `teams`, `players`, `matches`, `stats`, `match_events`, `match_access_tokens`, `match_signatures`, `match_roster`).
- Autenticación, roles (`admin`, `organizador`, `planillero`) y sesiones temporales por QR.
- Edge Functions (`manage-organizers`, `planillas-sso`, `redeem-match-qr`).
- Vulnerabilidades de cliente (XSS, bypass de CSP, filtración de secretos).

## Qué **no** se considera una vulnerabilidad

- La presencia de `VITE_SUPABASE_ANON_KEY` (o clave publishable) en el frontend: es pública por diseño; la autorización real se aplica mediante RLS en Supabase.
- La lectura pública de datos deportivos (ligas, fixture, posiciones, resultados y estadísticas): es el comportamiento intencional del sitio.
- Reportes automáticos sin impacto real ni prueba de concepto en el contexto de la aplicación.
