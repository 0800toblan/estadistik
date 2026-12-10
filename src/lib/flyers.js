// Lógica pura para generar datos de flyers (Tops, MVP y Matchday)
// sin dependencias de DOM ni React.

import { SEXO } from "./constants";
import { fmtFecha, verNombre } from "./formatters";
import { efectividad, matchScore, matchesOf, readStat, teamName } from "./helpers";
import { agruparJornadas, resultadoPartido } from "./jornadas";
import { calcularValoracion, mvpsDeLaJornadaPorGenero, mvpsDelPartidoPorGenero } from "./mvp";

export const FLYER_FORMATS = {
  stories: {
    id: "stories",
    label: "Stories (9:16)",
    short: "9:16",
    width: 1080,
    height: 1920,
  },
  feed: {
    id: "feed",
    label: "Feed (4:5)",
    short: "4:5",
    width: 1080,
    height: 1350,
  },
};

export const FLYER_TEMPLATES = {
  tops: {
    id: "tops",
    label: "Tops",
    badge: "TOPS",
    descripcion:
      "Ranking de goleadores, asistencias, rebotes, recuperaciones, efectividad o valoración",
  },
  mvp: {
    id: "mvp",
    label: "MVP",
    badge: "MVP",
    descripcion: "Jugador y jugadora más valiosos de la jornada o de un partido",
  },
  matchday: {
    id: "matchday",
    label: "Matchday",
    badge: "MATCHDAY",
    descripcion: "Cruces, horarios, sede y resultados de la jornada",
  },
};

export const TOP_CATEGORIES = {
  puntos: { key: "puntos", label: "Goleadores", titulo: "TOP GOLEADORES", unit: "PTS" },
  asistencias: {
    key: "asistencias",
    label: "Asistencias",
    titulo: "TOP ASISTENCIAS",
    unit: "ASIST",
  },
  rebotes: { key: "rebotes", label: "Rebotes", titulo: "TOP REBOTES", unit: "REB" },
  robos: { key: "robos", label: "Recuperaciones", titulo: "TOP RECUPERACIONES", unit: "REC" },
  efectividad: {
    key: "efectividad",
    label: "Efectividad %",
    titulo: "TOP EFECTIVIDAD",
    unit: "%",
    minTirosLiga: 5,
    minTirosJornada: 3,
  },
  valoracion: { key: "valoracion", label: "Valoración MVP", titulo: "TOP VALORACIÓN", unit: "VAL" },
};

const SEX_TAG = {
  varon: SEXO.varon.sim,
  mujer: SEXO.mujer.sim,
};

function matchesDeAlcance(db, ligaId, { jornada = "todas", incluirEnCurso = false } = {}) {
  const partidosLiga = matchesOf(db, ligaId);
  const validos = partidosLiga.filter(
    (m) => m.estado === "finalizado" || (incluirEnCurso && m.estado === "en_curso"),
  );
  if (jornada === "todas" || jornada === null || jornada === undefined || jornada === "") {
    return validos;
  }
  const numero = Number(jornada);
  const grupo = agruparJornadas(partidosLiga).find((j) => j.numero === numero);
  if (!grupo) return [];
  const idsJornada = new Set(grupo.partidos.map((m) => m.id));
  return validos.filter((m) => idsJornada.has(m.id));
}

export function calcularTopEstadisticas(
  db,
  ligaId,
  {
    categoria = "puntos",
    sexo = "todos",
    jornada = "todas",
    limite = 5,
    incluirEnCurso = false,
  } = {},
) {
  if (!db || !ligaId) return [];
  const cat = TOP_CATEGORIES[categoria] || TOP_CATEGORIES.puntos;
  const partidos = matchesDeAlcance(db, ligaId, { jornada, incluirEnCurso });
  if (partidos.length === 0) return [];

  const matchIds = new Set(partidos.map((m) => m.id));
  const playerMap = new Map((db.players || []).map((p) => [p.id, p]));
  const teamMap = new Map((db.teams || []).map((t) => [t.id, t]));
  const porJugador = new Map();

  for (const raw of db.stats || []) {
    if (!matchIds.has(raw.partido_id)) continue;
    const player = playerMap.get(raw.jugador_id);
    if (!player) continue;
    if (sexo !== "todos" && player.sexo !== sexo) continue;

    const s = readStat(raw);
    const valDetalle = calcularValoracion(s);
    if (!porJugador.has(player.id)) {
      porJugador.set(player.id, {
        player,
        team: teamMap.get(player.equipo_id) || null,
        partidos: 0,
        puntos: 0,
        tiros: 0,
        asistencias: 0,
        rebotes: 0,
        robos: 0,
        perdidas: 0,
        free_pass: 0,
        penales: 0,
        amarillas: 0,
        rojas: 0,
        valoracion: 0,
        tieneActividad: false,
      });
    }

    const agg = porJugador.get(player.id);
    agg.partidos += 1;
    agg.puntos += s.puntos;
    agg.tiros += s.tiros;
    agg.asistencias += s.asistencias;
    agg.rebotes += s.rebotes;
    agg.robos += s.robos;
    agg.perdidas += s.perdidas;
    agg.free_pass += s.free_pass;
    agg.penales += s.penales;
    agg.amarillas += s.amarillas;
    agg.rojas += s.rojas;
    agg.valoracion += valDetalle.valoracion;
    if (valDetalle.tieneActividad) agg.tieneActividad = true;
  }

  const esJornada =
    jornada !== "todas" && jornada !== null && jornada !== undefined && jornada !== "";
  const minTiros = esJornada
    ? TOP_CATEGORIES.efectividad.minTirosJornada
    : TOP_CATEGORIES.efectividad.minTirosLiga;

  const candidatos = [];
  for (const agg of porJugador.values()) {
    const efPct = efectividad(agg.puntos, agg.tiros);
    let valor = 0;
    let valorTexto = "";
    let secundario = "";

    if (cat.key === "efectividad") {
      if (agg.tiros < minTiros) continue;
      valor = efPct;
      valorTexto = `${Math.round(efPct)}%`;
      secundario = `${agg.puntos}/${agg.tiros} TIROS · ${agg.partidos} PJ`;
    } else if (cat.key === "valoracion") {
      if (!agg.tieneActividad) continue;
      valor = agg.valoracion;
      valorTexto = valor > 0 ? `+${valor}` : String(valor);
      secundario = `${agg.puntos} PTS · ${agg.asistencias} AS · ${agg.rebotes} REB · ${agg.partidos} PJ`;
    } else {
      valor = agg[cat.key] || 0;
      if (valor <= 0) continue;
      valorTexto = String(valor);
      if (cat.key === "puntos") {
        secundario =
          agg.tiros > 0
            ? `${Math.round(efPct)}% (${agg.puntos}/${agg.tiros}) · ${agg.partidos} PJ`
            : `${agg.partidos} PJ`;
      } else {
        const prom = (valor / Math.max(1, agg.partidos)).toFixed(1);
        secundario = `${prom}/PJ · ${agg.puntos} PTS · ${agg.partidos} PJ`;
      }
    }

    candidatos.push({
      player: agg.player,
      sexoSimbolo: SEX_TAG[agg.player.sexo] || "",
      team: agg.team,
      valor,
      valorTexto,
      secundario,
      partidos: agg.partidos,
      efectividadPct: efPct,
      stats: {
        puntos: agg.puntos,
        tiros: agg.tiros,
        asistencias: agg.asistencias,
        rebotes: agg.rebotes,
        robos: agg.robos,
        valoracion: agg.valoracion,
      },
    });
  }

  candidatos.sort((a, b) => {
    if (b.valor !== a.valor) return b.valor - a.valor;
    if (b.stats.puntos !== a.stats.puntos) return b.stats.puntos - a.stats.puntos;
    if (b.efectividadPct !== a.efectividadPct) return b.efectividadPct - a.efectividadPct;
    if (a.partidos !== b.partidos) return a.partidos - b.partidos;
    return verNombre(a.player.nombre).localeCompare(verNombre(b.player.nombre), "es");
  });

  const maxItems = Math.max(1, Number(limite) || 5);
  return candidatos.slice(0, maxItems).map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}

export function datosFlyerMvp(
  db,
  ligaId,
  { modo = "jornada", jornada = null, matchId = null } = {},
) {
  if (!db || !ligaId) {
    return {
      modo,
      etiqueta: modo === "partido" ? "MVP PARTIDO" : "MVP JORNADA",
      fechaTexto: "",
      subtituloSugerido: "",
      marcador: "",
      mvps: [],
      jornadaNumero: null,
      matchId: null,
    };
  }

  const partidosLiga = matchesOf(db, ligaId);

  if (modo === "partido") {
    const jugados = partidosLiga.filter(
      (m) => m.estado === "finalizado" || m.estado === "en_curso",
    );
    const match = matchId
      ? partidosLiga.find((m) => m.id === matchId) || null
      : jugados[jugados.length - 1] || partidosLiga[0] || null;

    if (!match) {
      return {
        modo: "partido",
        etiqueta: "MVP PARTIDO",
        fechaTexto: "",
        subtituloSugerido: "",
        marcador: "",
        mvps: [],
        jornadaNumero: null,
        matchId: null,
      };
    }

    const mvps = mvpsDelPartidoPorGenero(db, match.id);
    const scoreA = matchScore(db, match.id, match.equipo_a_id);
    const scoreB = matchScore(db, match.id, match.equipo_b_id);
    const nameA = teamName(db, match.equipo_a_id);
    const nameB = teamName(db, match.equipo_b_id);
    const jugado = match.estado === "finalizado" || match.estado === "en_curso";
    const marcador = jugado ? `${nameA} ${scoreA} - ${scoreB} ${nameB}` : `${nameA} vs ${nameB}`;
    const fechaTexto = [fmtFecha(match.fecha), match.lugar].filter(Boolean).join(" · ");
    const etiqueta =
      Number(match.ronda) > 0 ? `JORNADA ${String(match.ronda).padStart(2, "0")}` : "MVP PARTIDO";

    return {
      modo: "partido",
      etiqueta,
      fechaTexto,
      subtituloSugerido: [marcador, fechaTexto].filter(Boolean).join(" // "),
      marcador,
      mvps,
      jornadaNumero: Number(match.ronda) > 0 ? Number(match.ronda) : null,
      matchId: match.id,
    };
  }

  const jornadas = agruparJornadas(partidosLiga);
  let elegida = null;
  if (jornada !== null && jornada !== undefined && jornada !== "") {
    elegida = jornadas.find((j) => j.numero === Number(jornada)) || null;
  } else {
    const conMvp = jornadas.filter((j) => mvpsDeLaJornadaPorGenero(db, j.partidos).length > 0);
    elegida = conMvp[conMvp.length - 1] || jornadas[jornadas.length - 1] || null;
  }

  if (!elegida) {
    return {
      modo: "jornada",
      etiqueta: "MVP JORNADA",
      fechaTexto: "",
      subtituloSugerido: "",
      marcador: "",
      mvps: [],
      jornadaNumero: null,
      matchId: null,
    };
  }

  const mvps = mvpsDeLaJornadaPorGenero(db, elegida.partidos);
  const etiqueta = `JORNADA ${String(elegida.numero).padStart(2, "0")}`;
  const fechaTexto = elegida.fecha ? fmtFecha(elegida.fecha) : "";

  return {
    modo: "jornada",
    etiqueta,
    fechaTexto,
    subtituloSugerido: [etiqueta, fechaTexto].filter(Boolean).join(" · "),
    marcador: "",
    mvps,
    jornadaNumero: elegida.numero,
    matchId: null,
  };
}

function lugarPredominante(partidos = []) {
  const counts = new Map();
  for (const m of partidos) {
    const l = (m?.lugar || "").trim();
    if (!l) continue;
    counts.set(l, (counts.get(l) || 0) + 1);
  }
  let mejor = "";
  let max = 0;
  for (const [lugar, count] of counts.entries()) {
    if (count > max) {
      max = count;
      mejor = lugar;
    }
  }
  return mejor;
}

export function datosFlyerMatchday(db, ligaId, { jornada = null } = {}) {
  if (!db || !ligaId) {
    return {
      jornadaNumero: null,
      etiqueta: "MATCHDAY",
      fechaTexto: "",
      lugarPrincipal: "",
      estado: "vacia",
      partidos: [],
    };
  }

  const jornadas = agruparJornadas(matchesOf(db, ligaId));
  if (jornadas.length === 0) {
    return {
      jornadaNumero: null,
      etiqueta: "MATCHDAY",
      fechaTexto: "",
      lugarPrincipal: "",
      estado: "vacia",
      partidos: [],
    };
  }

  let elegida = null;
  if (jornada !== null && jornada !== undefined && jornada !== "") {
    elegida = jornadas.find((j) => j.numero === Number(jornada)) || null;
  } else {
    elegida =
      jornadas.find((j) => j.estado === "en_vivo") ||
      jornadas.find((j) => j.estado === "parcial") ||
      jornadas.find((j) => j.estado === "pendiente") ||
      jornadas[jornadas.length - 1];
  }

  if (!elegida) {
    return {
      jornadaNumero: null,
      etiqueta: "MATCHDAY",
      fechaTexto: "",
      lugarPrincipal: "",
      estado: "vacia",
      partidos: [],
    };
  }

  const getScore = (matchId, teamId) => matchScore(db, matchId, teamId);
  const partidos = elegida.partidos.map((m) => ({
    id: m.id,
    equipoAId: m.equipo_a_id,
    equipoBId: m.equipo_b_id,
    equipoA: teamName(db, m.equipo_a_id),
    equipoB: teamName(db, m.equipo_b_id),
    hora: m.hora || "",
    fecha: fmtFecha(m.fecha),
    lugar: m.lugar || "",
    estado: m.estado,
    etapa: m.etapa || "",
    resultado: resultadoPartido(m, getScore),
  }));

  return {
    jornadaNumero: elegida.numero,
    etiqueta: `JORNADA ${String(elegida.numero).padStart(2, "0")}`,
    fechaTexto: elegida.fecha ? fmtFecha(elegida.fecha) : "",
    lugarPrincipal: lugarPredominante(elegida.partidos),
    estado: elegida.estado,
    partidos,
  };
}

export function defaultsTextoFlyer({
  tipo = "tops",
  ligaNombre = "LIGA DE KORFBALL",
  categoria = "puntos",
  sexo = "todos",
  jornada = "todas",
  mvpData = null,
  matchdayData = null,
}) {
  const ligaUpper = (ligaNombre || "LIGA DE KORFBALL").toUpperCase();

  if (tipo === "mvp") {
    const esPartido = mvpData?.modo === "partido";
    const titulo = esPartido ? "MVP DEL PARTIDO" : "MVPs DE LA FECHA";
    const subtitulo =
      mvpData?.subtituloSugerido || (esPartido ? ligaUpper : `${ligaUpper} · VALORACIÓN`);
    const etiqueta = mvpData?.etiqueta || (esPartido ? "MVP PARTIDO" : "MVP JORNADA");
    return { titulo, subtitulo, etiqueta, pie: ligaUpper };
  }

  if (tipo === "matchday") {
    const etiqueta = matchdayData?.etiqueta || "MATCHDAY";
    const titulo = "MATCHDAY";
    const subtitulo =
      [matchdayData?.fechaTexto, matchdayData?.lugarPrincipal].filter(Boolean).join(" · ") ||
      ligaUpper;
    return { titulo, subtitulo, etiqueta, pie: ligaUpper };
  }

  const cat = TOP_CATEGORIES[categoria] || TOP_CATEGORIES.puntos;
  const sexoSub =
    sexo === "varon" ? "RAMA MASCULINA" : sexo === "mujer" ? "RAMA FEMENINA" : "RAMA MIXTA";
  const esJornada =
    jornada !== "todas" && jornada !== null && jornada !== undefined && jornada !== "";
  const etiqueta = esJornada ? `JORNADA ${String(jornada).padStart(2, "0")}` : "TEMPORADA";

  return {
    titulo: cat.titulo,
    subtitulo: `${ligaUpper} · ${sexoSub}`,
    etiqueta,
    pie: `${ligaUpper} // ESTADISTIK`,
  };
}

function slugify(str = "") {
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function nombreArchivoFlyer({
  tipo = "tops",
  formato = "stories",
  ligaNombre = "",
  etiqueta = "",
} = {}) {
  const partes = [
    "estadistik",
    slugify(tipo),
    slugify(etiqueta),
    slugify(ligaNombre),
    slugify(formato),
  ].filter(Boolean);
  return `${partes.join("-")}.png`;
}
