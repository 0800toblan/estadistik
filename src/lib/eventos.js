// Texto y tipo de los eventos del minuto a minuto para una estadística.
// Al corregir (delta < 0) se registra una anulación en vez de borrar el evento
// original: la RLS de match_events no permite DELETE y así queda la trazabilidad.
const ETIQUETAS = {
  puntos: "GOL convertido",
  tiros: "Tiro fallado",
  asistencias: "Asistencia",
  rebotes: "Rebote capturado",
  robos: "Recuperación de balón",
  perdidas: "Pérdida de balón",
  free_pass: "Falta (Free pass)",
  penales: "Falta de penal",
  amarillas: "Tarjeta AMARILLA",
  rojas: "Tarjeta ROJA (Expulsión)",
};

export function eventoStat(field, delta) {
  const etiqueta = ETIQUETAS[field] || field;
  return {
    tipo: delta < 0 ? `${field.toUpperCase()}_ANULADO` : field.toUpperCase(),
    texto: delta < 0 ? `${etiqueta} — anulación` : etiqueta,
  };
}

/**
 * Agrupa eventos de ASISTENCIAS con su correspondiente GOL (PUNTOS) del mismo equipo
 * y período cuando ocurren dentro de una ventana de 30s, para mostrar la asistencia
 * debajo del gol sin un minuto independiente.
 */
export function agruparAsistenciasConGoles(eventos = []) {
  if (!Array.isArray(eventos) || eventos.length === 0) return [];
  const cloned = eventos.map((ev) => ({ ...ev }));
  const pairedAssistIndexes = new Set();
  const pairedGoalIndexes = new Set();

  for (let i = 0; i < cloned.length; i++) {
    const ev = cloned[i];
    if (ev.tipo !== "ASISTENCIAS" || !ev.equipo_id) continue;
    const segA = Number(ev.segundo_neto) || 0;
    const perA = Number(ev.periodo) || 1;

    let matchIdx = -1;
    for (let j = 0; j < cloned.length; j++) {
      if (pairedGoalIndexes.has(j)) continue;
      const g = cloned[j];
      if (g.tipo !== "PUNTOS" || g.equipo_id !== ev.equipo_id) continue;
      if ((Number(g.periodo) || 1) !== perA) continue;
      const segG = Number(g.segundo_neto) || 0;
      if (Math.abs(segA - segG) <= 30) {
        matchIdx = j;
        if (j > i) break; // En orden descendente, el gol inmediatamente previo es el más cercano
      }
    }

    if (matchIdx !== -1) {
      pairedAssistIndexes.add(i);
      pairedGoalIndexes.add(matchIdx);
      cloned[matchIdx].asistenciaDetalle = ev.detalle;
    }
  }

  return cloned.filter((_, idx) => !pairedAssistIndexes.has(idx));
}
