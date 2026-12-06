// Lógica pura del timer sincronizado de partido (etapas, cuenta regresiva, tiempo muerto).
// Funciona tanto con el esquema extendido (0013_timer_en_vivo.sql) como con partidos previos.

import { SEGUNDOS_POR_TIEMPO } from "./constants";

export const TIMER_STAGES = [
  { id: "WARMUP", label: "ENTRADA EN CALOR", short: "CALOR", duracionSeg: 15 * 60 },
  { id: "FIRST_HALF", label: "PRIMER TIEMPO", short: "1T", duracionSeg: SEGUNDOS_POR_TIEMPO },
  { id: "HALFTIME", label: "ENTRETIEMPO", short: "ET", duracionSeg: 5 * 60 },
  { id: "SECOND_HALF", label: "SEGUNDO TIEMPO", short: "2T", duracionSeg: SEGUNDOS_POR_TIEMPO },
];

export const TIMEOUT_DEFAULT_SEG = 60;

export function etapaConfig(etapa) {
  return TIMER_STAGES.find((s) => s.id === etapa) || TIMER_STAGES[0];
}

export function restanteDeEtapa(match, etapa) {
  const cfg = etapaConfig(etapa);
  const guardado = match?.timer_etapas_restante?.[etapa];
  if (guardado == null) return cfg.duracionSeg;
  return Math.max(0, Number(guardado) || 0);
}

export function esEtapaDeJuego(etapa) {
  return etapa === "FIRST_HALF" || etapa === "SECOND_HALF";
}

export function siguienteEtapa(etapa) {
  const idx = TIMER_STAGES.findIndex((s) => s.id === etapa);
  if (idx < 0 || idx >= TIMER_STAGES.length - 1) return null;
  return TIMER_STAGES[idx + 1].id;
}

export function etapaAnterior(etapa) {
  const idx = TIMER_STAGES.findIndex((s) => s.id === etapa);
  if (idx <= 0) return null;
  return TIMER_STAGES[idx - 1].id;
}

export function inferirEtapa(match) {
  if (!match) return "WARMUP";
  if (match.timer_etapa && TIMER_STAGES.some((s) => s.id === match.timer_etapa)) {
    return match.timer_etapa;
  }
  const periodo = Number(match.periodo) || 1;
  if (periodo === 2) return "SECOND_HALF";
  if (match.estado === "en_curso" && match.periodo_estado === "finalizado") return "HALFTIME";
  if (match.estado === "en_curso") return "FIRST_HALF";
  return "WARMUP";
}

// Calcula el estado instantáneo del timer en cliente a partir del último snapshot del servidor
// y un offset opcional (serverNowMs - clientNowMs) para compensar desfases de reloj entre dispositivos.
export function calcularEstadoTimer(match, nowMs = Date.now(), serverOffsetMs = 0) {
  const etapa = inferirEtapa(match);
  const cfg = etapaConfig(etapa);
  if (!match) {
    return {
      etapa,
      etiqueta: cfg.label,
      corto: cfg.short,
      duracionSeg: cfg.duracionSeg,
      restanteSeg: cfg.duracionSeg,
      transcurridoSeg: 0,
      corriendo: false,
      finalizadoEtapa: false,
      timeoutActivo: false,
      timeoutRestanteSeg: 0,
      timeoutDuracionSeg: TIMEOUT_DEFAULT_SEG,
      timeoutEquipoId: null,
      version: 0,
      actualizadoPor: null,
    };
  }

  const serverNow = nowMs + (Number(serverOffsetMs) || 0);
  const duracionSeg = Math.max(1, Number(match.timer_duracion_seg) || cfg.duracionSeg);

  const baseRestante =
    match.timer_restante_seg != null
      ? Math.max(0, Number(match.timer_restante_seg) || 0)
      : esEtapaDeJuego(etapa)
        ? Math.max(
            0,
            duracionSeg -
              Math.max(
                0,
                (Number(match.reloj_segundos) || 0) - (Number(match.periodo_base_segundos) || 0),
              ),
          )
        : duracionSeg;

  const corriendo = Boolean(match.reloj_corriendo) && match.estado !== "finalizado";
  const actualizadoMs = match.reloj_actualizado_en
    ? new Date(match.reloj_actualizado_en).getTime()
    : null;
  const elapsedSeg =
    corriendo && actualizadoMs && !Number.isNaN(actualizadoMs)
      ? Math.max(0, Math.floor((serverNow - actualizadoMs) / 1000))
      : 0;

  const restanteSeg = Math.max(0, baseRestante - elapsedSeg);
  const transcurridoSeg = Math.max(0, duracionSeg - restanteSeg);

  const timeoutDuracionSeg = Math.max(1, Number(match.timeout_duracion_seg) || TIMEOUT_DEFAULT_SEG);
  const timeoutInicioMs = match.timeout_inicio_en
    ? new Date(match.timeout_inicio_en).getTime()
    : null;
  let timeoutRestanteSeg = 0;
  let timeoutActivo = Boolean(match.timeout_activo);
  if (timeoutActivo && timeoutInicioMs && !Number.isNaN(timeoutInicioMs)) {
    const timeoutElapsed = Math.max(0, Math.floor((serverNow - timeoutInicioMs) / 1000));
    timeoutRestanteSeg = Math.max(0, timeoutDuracionSeg - timeoutElapsed);
    if (timeoutRestanteSeg === 0) timeoutActivo = false;
  } else if (timeoutActivo) {
    timeoutRestanteSeg = timeoutDuracionSeg;
  }

  return {
    etapa,
    etiqueta: cfg.label,
    corto: cfg.short,
    duracionSeg,
    restanteSeg,
    transcurridoSeg,
    corriendo: corriendo && restanteSeg > 0 && !timeoutActivo,
    finalizadoEtapa: restanteSeg === 0,
    timeoutActivo,
    timeoutRestanteSeg,
    timeoutDuracionSeg,
    timeoutEquipoId: match.timeout_equipo_id || null,
    version: Number(match.timer_version) || 0,
    actualizadoPor: match.timer_actualizado_por || null,
  };
}
