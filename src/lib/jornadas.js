// Agrupación y estado de las jornadas del torneo.
// La app guarda la jornada en matches.ronda; si falta (datos viejos), se
// deduce por fecha para que el calendario no amontone todo en la Jornada 01.

const fechaDe = (match) => match?.fecha || "sin-fecha";

const compararPartidos = (a, b) =>
  `${fechaDe(a)} ${a?.hora || ""}`.localeCompare(`${fechaDe(b)} ${b?.hora || ""}`);

export function agruparJornadas(matches = []) {
  const sinRonda = matches.filter((m) => !(Number(m?.ronda) > 0));
  const fechas = [...new Set(sinRonda.map(fechaDe))].sort();
  const rondaPorFecha = new Map(fechas.map((fecha, idx) => [fecha, idx + 1]));

  const grupos = new Map();
  for (const match of matches) {
    const ronda =
      Number(match?.ronda) > 0 ? Number(match.ronda) : rondaPorFecha.get(fechaDe(match));
    if (!grupos.has(ronda)) grupos.set(ronda, []);
    grupos.get(ronda).push(match);
  }

  return [...grupos.entries()]
    .sort(([a], [b]) => a - b)
    .map(([numero, partidos]) => {
      const ordenados = [...partidos].sort(compararPartidos);
      return {
        numero,
        partidos: ordenados,
        fecha: ordenados.find((m) => m?.fecha)?.fecha || null,
        estado: estadoJornada(ordenados),
        finalizados: ordenados.filter((m) => m?.estado === "finalizado").length,
      };
    });
}

export function estadoJornada(partidos = []) {
  if (partidos.length === 0) return "vacia";
  if (partidos.every((m) => m?.estado === "finalizado")) return "completa";
  if (partidos.some((m) => m?.estado === "en_curso")) return "en_vivo";
  if (partidos.some((m) => m?.estado === "finalizado")) return "parcial";
  return "pendiente";
}

// Resultado de un partido listo para mostrar: solo cuenta como empate cuando
// terminó, para no marcar un 0-0 que todavía se está jugando.
export function resultadoPartido(match, getScore) {
  if (!match || typeof getScore !== "function") return null;

  const jugado = match.estado === "finalizado" || match.estado === "en_curso";
  if (!jugado) {
    return { jugado: false, golesA: 0, golesB: 0, empate: false, ganadorId: null };
  }

  const golesA = Number(getScore(match.id, match.equipo_a_id)) || 0;
  const golesB = Number(getScore(match.id, match.equipo_b_id)) || 0;
  const empate = match.estado === "finalizado" && golesA === golesB;
  const ganadorId = empate
    ? null
    : golesA > golesB
      ? match.equipo_a_id
      : golesB > golesA
        ? match.equipo_b_id
        : null;

  return { jugado, golesA, golesB, empate, ganadorId };
}
