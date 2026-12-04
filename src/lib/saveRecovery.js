// Resume los cambios que se descartan cuando la base rechaza un guardado
// completo (por ejemplo, por RLS). Sirve para avisarle al usuario qué se perdió.

const TABLAS = [
  ["leagues", "liga", "ligas"],
  ["teams", "equipo", "equipos"],
  ["players", "jugador", "jugadores"],
  ["matches", "partido", "partidos"],
  ["stats", "estadística", "estadísticas"],
];

// Compara fila por fila sin depender del orden de las claves.
const mismaFila = (a, b) => {
  if (!a || !b) return a === b;
  const claves = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const clave of claves) {
    if (a[clave] !== b[clave]) return false;
  }
  return true;
};

export function resumenCambios(prev, next) {
  const antes = prev || {};
  const despues = next || {};
  const partes = [];

  for (const [tabla, singular, plural] of TABLAS) {
    const pendientes = new Map((antes[tabla] || []).map((fila) => [fila.id, fila]));
    let altas = 0;
    let ediciones = 0;

    for (const fila of despues[tabla] || []) {
      const vieja = pendientes.get(fila.id);
      if (!vieja) altas++;
      else if (!mismaFila(vieja, fila)) ediciones++;
      pendientes.delete(fila.id);
    }

    const bajas = pendientes.size;
    const total = altas + ediciones + bajas;
    if (total > 0) partes.push(`${total} ${total === 1 ? singular : plural}`);
  }

  return partes.join(", ");
}
