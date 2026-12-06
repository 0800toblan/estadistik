// Helpers puros para registrar hasta 3 planilleros por partido en matches.planillero_nombre.

export const MAX_PLANILLEROS = 3;
export const SEPARADOR_PLANILLEROS = " · ";

export function limpiarNombrePlanillero(valor = "") {
  return String(valor || "")
    .replace(/\s+/g, " ")
    .trim();
}

export function esNombrePlanilleroValido(valor = "") {
  return limpiarNombrePlanillero(valor).split(" ").filter(Boolean).length >= 2;
}

export function parsePlanilleros(raw = "") {
  if (!raw) return [];
  return String(raw)
    .split(/[·|,]/)
    .map((n) => limpiarNombrePlanillero(n))
    .filter(Boolean)
    .slice(0, MAX_PLANILLEROS);
}

export function formatPlanilleros(lista = []) {
  return lista
    .map((n) => limpiarNombrePlanillero(n))
    .filter(Boolean)
    .slice(0, MAX_PLANILLEROS)
    .join(SEPARADOR_PLANILLEROS);
}
