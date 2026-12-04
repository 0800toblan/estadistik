// Cuartos de final de la Copa: 3.° vs 6.° y 4.° vs 5.° a partido único.
// Los puestos llegan desde computeLockedBracket (lockedSlots), cada uno con
// { team, rank, status } y se pueden bloquear de a pares, así que un cruce
// existe solo cuando sus dos equipos ya están definidos.

export const RONDA_CUARTOS = 11;
export const ETAPAS_CUARTOS = ["CF1", "CF2"];

const equipoEn = (lockedSlots, puesto) => lockedSlots?.[puesto]?.team || null;

export function crucesDeCuartos(lockedSlots = {}) {
  const cf1 = {
    etapa: "CF1",
    ronda: RONDA_CUARTOS,
    equipo_a_id: equipoEn(lockedSlots, 3)?.id,
    equipo_b_id: equipoEn(lockedSlots, 6)?.id,
  };
  const cf2 = {
    etapa: "CF2",
    ronda: RONDA_CUARTOS,
    equipo_a_id: equipoEn(lockedSlots, 4)?.id,
    equipo_b_id: equipoEn(lockedSlots, 5)?.id,
  };
  return [cf1, cf2].filter((c) => c.equipo_a_id && c.equipo_b_id);
}

// Etapas de cuartos que ya están en la planilla (para no duplicarlas si se
// toca el botón dos veces o si la liga ya tiene uno de los dos cruces).
export function etapasDeCuartos(matches = [], ligaId) {
  return new Set(
    matches
      .filter((m) => (!ligaId || m?.liga_id === ligaId) && ETAPAS_CUARTOS.includes(m?.etapa))
      .map((m) => m.etapa),
  );
}

// Partidos listos para sumar a la planilla. No incluye los cruces que ya
// existen y deja los partidos en "pendiente" (todavía no se jugaron).
export function partidosDeCuartos({ lockedSlots, ligaId, fecha, existentes = [], idDe }) {
  const ya = etapasDeCuartos(existentes, ligaId);
  return crucesDeCuartos(lockedSlots)
    .filter((c) => !ya.has(c.etapa))
    .map((c) => ({
      id: idDe(),
      liga_id: ligaId,
      equipo_a_id: c.equipo_a_id,
      equipo_b_id: c.equipo_b_id,
      fecha,
      hora: null,
      lugar: null,
      ronda: c.ronda,
      fase: "copa",
      zona: null,
      etapa: c.etapa,
      estado: "pendiente",
      periodo: 1,
      periodo_estado: "pendiente",
      periodo_base_segundos: 0,
      reloj_segundos: 0,
      reloj_corriendo: false,
      reloj_actualizado_en: null,
      resultado_equipo_a: 0,
      resultado_equipo_b: 0,
    }));
}
