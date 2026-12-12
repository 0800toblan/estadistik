import { fechaISOLocal } from "./formatters";

function compareByTime(a, b) {
  return (a.hora || "99:99").localeCompare(b.hora || "99:99");
}

function groupByFecha(lista, { desc = false } = {}) {
  const map = new Map();
  for (const m of lista) {
    const key = m.fecha || "Sin fecha";
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(m);
  }
  const entries = Array.from(map.entries()).map(([fecha, items]) => {
    const sorted = [...items].sort((a, b) => {
      const liveA = a.estado === "en_curso" ? 0 : 1;
      const liveB = b.estado === "en_curso" ? 0 : 1;
      if (liveA !== liveB) return liveA - liveB;
      return compareByTime(a, b);
    });
    return [fecha, sorted];
  });

  entries.sort(([fa], [fb]) => {
    if (fa === "Sin fecha") return 1;
    if (fb === "Sin fecha") return -1;
    return desc ? fb.localeCompare(fa) : fa.localeCompare(fb);
  });
  return entries;
}

/**
 * Ordena y agrupa partidos por fecha priorizando la próxima fecha activa
 * (en curso / pendiente >= hoy primero, luego pendientes previos) y enviando
 * los finalizados debajo.
 */
export function ordenarYAgruparPartidos(
  partidos = [],
  { filter = "todos", todayIso = fechaISOLocal() } = {},
) {
  const filtered = (partidos || []).filter((m) =>
    filter === "todos" ? true : m.estado === filter,
  );

  const activos = filtered.filter((m) => m.estado !== "finalizado");
  const finalizados = filtered.filter((m) => m.estado === "finalizado");

  const activosEnVivoOProx = activos.filter(
    (m) => m.estado === "en_curso" || !m.fecha || m.fecha >= todayIso,
  );
  const activosAnteriores = activos.filter(
    (m) => m.estado !== "en_curso" && m.fecha && m.fecha < todayIso,
  );

  const gruposActivos = [
    ...groupByFecha(activosEnVivoOProx, { desc: false }),
    ...groupByFecha(activosAnteriores, { desc: true }),
  ];

  const gruposFinalizados = groupByFecha(finalizados, { desc: true });

  return {
    gruposActivos,
    gruposFinalizados,
    totalFiltrados: filtered.length,
  };
}
