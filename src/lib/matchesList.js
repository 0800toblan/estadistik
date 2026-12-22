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
 * Devuelve "HOY" o "MAÑANA" si `fechaIso` coincide con hoy o mañana en hora local.
 */
export function etiquetaFechaRelativa(fechaIso, todayIso = fechaISOLocal()) {
  if (!fechaIso || !todayIso) return null;
  if (fechaIso === todayIso) return "HOY";
  const [y, m, d] = todayIso.split("-").map(Number);
  if (!y || !m || !d) return null;
  const tomorrow = new Date(y, m - 1, d + 1);
  const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
  if (fechaIso === tomorrowIso) return "MAÑANA";
  return null;
}

/**
 * Ordena y agrupa partidos por fecha priorizando la próxima fecha activa
 * (en curso / pendiente >= hoy primero, luego pendientes previos) y enviando
 * los finalizados debajo. Soporta filtro por estado y por equipo.
 */
export function ordenarYAgruparPartidos(
  partidos = [],
  { filter = "todos", teamId = "", todayIso = fechaISOLocal() } = {},
) {
  const byTeam = teamId
    ? (partidos || []).filter((m) => m.equipo_a_id === teamId || m.equipo_b_id === teamId)
    : partidos || [];

  const counts = {
    todos: byTeam.length,
    en_curso: byTeam.filter((m) => m.estado === "en_curso").length,
    en_revision: byTeam.filter((m) => m.estado === "en_revision").length,
    pendiente: byTeam.filter((m) => m.estado === "pendiente").length,
    finalizado: byTeam.filter((m) => m.estado === "finalizado").length,
  };

  const filtered = byTeam.filter((m) => (filter === "todos" ? true : m.estado === filter));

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
    counts,
  };
}
