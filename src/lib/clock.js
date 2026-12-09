// Reloj por tiempos y minutos (tiempos muertos) del partido.
// El reloj de la base es acumulado (reloj_segundos); cada tiempo se muestra
// restando el segundo en que arrancó ese tiempo (periodo_base_segundos).

import { MINUTOS_POR_EQUIPO, SEGUNDOS_POR_TIEMPO } from "./constants";

export const periodoLabel = (periodo) => (Number(periodo) === 2 ? "2do tiempo" : "1er tiempo");

export const periodoCorto = (periodo) => (Number(periodo) === 2 ? "2T" : "1T");

export const estadoPeriodo = (match) => {
  if (!match) return "pendiente";
  if (match.periodo_estado) return match.periodo_estado;
  if (match.estado === "finalizado") return "finalizado";
  if (match.estado === "en_curso") return "en_curso";
  return "pendiente";
};

export const segundosDelPeriodo = (match, segundosTotales) => {
  const base = Number(match?.periodo_base_segundos) || 0;
  return Math.max(0, (Number(segundosTotales) || 0) - base);
};

export const segundosDeEvento = (evento) => {
  if (!evento) return 0;
  if (evento.segundo_periodo != null) return Math.max(0, Number(evento.segundo_periodo) || 0);
  const total = Math.max(0, Number(evento.segundo_neto) || 0);
  return Number(evento.periodo) === 2 ? Math.max(0, total - SEGUNDOS_POR_TIEMPO) : total;
};

// Minuto de planilla: 0:00 a 0:59 es 1', 1:00 a 1:59 es 2' y 25:00 queda en 25'.
export const minutoDe = (segundos) => {
  const s = Math.max(0, Math.floor(Number(segundos) || 0));
  const minuto = Math.min(SEGUNDOS_POR_TIEMPO / 60, Math.floor(s / 60) + 1);
  return `${Math.max(1, minuto)}'`;
};

export const minutosUsados = (eventos, equipoId, periodo) =>
  (eventos || []).filter(
    (e) =>
      e.tipo === "MINUTO" &&
      e.equipo_id === equipoId &&
      (Number(e.periodo) || 1) === (Number(periodo) || 1),
  ).length;

export const puedePedirMinuto = (eventos, equipoId, periodo) =>
  minutosUsados(eventos, equipoId, periodo) < MINUTOS_POR_EQUIPO;

/**
 * Impide pedir un nuevo tiempo muerto mientras hay uno en curso o si el reloj
 * de juego no se reanudó (no avanzó al menos 1 segundo) desde el último minuto.
 */
export const juegoReanudadoParaMinuto = (
  eventos,
  periodo,
  segundosPeriodo,
  timeoutActivo = false,
) => {
  if (timeoutActivo) return false;
  const per = Number(periodo) || 1;
  const minutosPeriodo = (eventos || []).filter(
    (e) => e.tipo === "MINUTO" && (Number(e.periodo) || 1) === per,
  );
  if (minutosPeriodo.length === 0) return true;
  const ultimoSeg = Math.max(
    ...minutosPeriodo.map((e) => Number(e.segundo_periodo ?? e.segundo) || 0),
  );
  return (Number(segundosPeriodo) || 0) > ultimoSeg;
};
