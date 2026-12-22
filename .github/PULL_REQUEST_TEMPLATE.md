## Qué cambia

- **Área / módulo (`ruta/archivo.ext`):**
  - Describí los cambios concretos de forma clara y concisa.

## Por qué

Explicá el problema que resuelve o la necesidad funcional que motiva este PR.

## RLS, roles y migraciones

- Migraciones a aplicar en Supabase: `supabase/migrations/NNNN_descripcion.sql` (indicar si ya fueron aplicadas o si están pendientes).
- Edge Functions afectadas / redeploy requerido (o "Ninguna").
- Cambios en RLS o roles (o "Sin cambios de base de datos ni RLS.").

## Cómo probarlo

1. Pasos concretos para verificar en escritorio.
2. Pasos concretos para verificar en móvil (DevTools / celular).

## Capturas

<!-- Adjuntar capturas o video si el PR modifica la UI -->

## Verificación

- [ ] `./init.sh` (o `format:check`, `lint`, `test` y `build`) pasa sin errores.
- [ ] Sin `console.log` sueltos.
- [ ] `progress.md` y `feature_list.json` actualizados si corresponde.
