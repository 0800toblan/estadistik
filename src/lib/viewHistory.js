export function sameView(a, b) {
  return Boolean(a && b && a.name === b.name && a.matchId === b.matchId && a.teamId === b.teamId);
}

/**
 * Registra la vista anterior en la pila de navegación cuando cambia el tipo de vista.
 * Cambiar de parámetro dentro de la misma vista (ej. cambiar equipo en TeamsView)
 * no apila entradas intermedias para que "Volver" regrese a la vista previa real.
 */
export function pushViewHistory(stack, prev, next) {
  if (!next) return stack;
  if (next.name === "home") return [];
  if (!prev || prev.name === next.name) return stack;
  const top = stack[stack.length - 1];
  if (sameView(top, prev)) return stack;
  return [...stack, prev];
}

/**
 * Obtiene la vista anterior desde la pila o usa `fallback` si está vacía.
 */
export function popViewHistory(stack, fallback = { name: "home" }) {
  if (!stack || stack.length === 0) {
    return { target: fallback, nextStack: [] };
  }
  return {
    target: stack[stack.length - 1],
    nextStack: stack.slice(0, -1),
  };
}
