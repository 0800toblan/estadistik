// Lógica pura para generar datos de flyers (Tops, MVP, Matchday, En vivo y Promo App)
// sin dependencias de DOM ni React.

import { verNombre } from "./formatters";
import { efectividad, matchScore, matchesOf, readStat, teamName } from "./helpers";
import { agruparJornadas, resultadoPartido } from "./jornadas";
import { calcularValoracion, mvpsDeLaJornadaPorGenero, mvpsDelPartidoPorGenero } from "./mvp";

export const APP_PUBLIC_URL = "https://estadistik.vercel.app";

export function urlPublicaApp(pathHash = "") {
  let base = APP_PUBLIC_URL;
  if (typeof window !== "undefined" && window.location?.origin) {
    const origin = window.location.origin;
    if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
      base = origin;
    }
  }
  const cleanHash = String(pathHash || "").replace(/^\/+/, "");
  return cleanHash ? `${base}/${cleanHash}` : base;
}

export const FLYER_TEXT_LIMITS = {
  titulo: 28,
  subtitulo: 48,
  etiqueta: 18,
  pie: 40,
};

export function recortarTextoFlyer(texto, maxLen) {
  const s = String(texto ?? "");
  return maxLen > 0 && s.length > maxLen ? s.slice(0, maxLen) : s;
}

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
    descripcion: "Jugador y jugadora más valiosos de la jornada o de un partido finalizado",
  },
  matchday: {
    id: "matchday",
    label: "Matchday",
    badge: "MATCHDAY",
    descripcion: "Cruces, horarios y sede de la jornada completa o por cruce individual",
  },
  en_vivo: {
    id: "en_vivo",
    label: "En vivo",
    badge: "EN VIVO",
    descripcion: "Marcador en vivo, período actual y figuras del partido en curso",
  },
  promo: {
    id: "promo",
    label: "Promo App",
    badge: "PROMO APP",
    descripcion: "Flyer promocional de Estadistik con QR directo a la pantalla de inicio",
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

export const PROMO_FEATURES = [
  {
    id: "en_vivo",
    titulo: "PARTIDOS EN VIVO",
    detalle: "Marcador, reloj neto y minuto a minuto al instante",
  },
  {
    id: "estadisticas",
    titulo: "ESTADÍSTICAS COMPLETAS",
    detalle: "Goles, tiros, efectividad, asistencias, rebotes y recuperaciones",
  },
  {
    id: "mvp",
    titulo: "RANKING MVP",
    detalle: "Valoración automática varón y mujer por partido y jornada",
  },
  {
    id: "posiciones",
    titulo: "TABLA DE POSICIONES",
    detalle: "Posiciones, diferencia de gol y puntos actualizados",
  },
  {
    id: "copa",
    titulo: "FIXTURE Y COPA",
    detalle: "Calendario por jornadas, cruces y cuadro de playoffs",
  },
  {
    id: "equipos",
    titulo: "EQUIPOS Y PLANTELES",
    detalle: "Nóminas, dorsales e historial de cada equipo",
  },
];

export const DEFAULT_PROMO_FEATURES = ["en_vivo", "estadisticas", "mvp", "posiciones"];

// Orden estable del torneo por jornada y posición dentro de cada jornada,
// evitando depender de fechas modificadas por reapertura de planillas.
export function partidosOrdenadosPorJornada(db, ligaId) {
  if (!db || !ligaId) return [];
  const jornadas = agruparJornadas(matchesOf(db, ligaId));
  const lista = [];
  for (const j of jornadas) {
    j.partidos.forEach((match, idx) => {
      lista.push({
        match,
        jornadaNumero: j.numero,
        numeroPartido: idx + 1,
      });
    });
  }
  return lista;
}

function matchesFinalizadosDeAlcance(db, ligaId, { jornada = "todas" } = {}) {
  const ordenados = partidosOrdenadosPorJornada(db, ligaId).filter(
    ({ match }) => match.estado === "finalizado",
  );
  if (jornada === "todas" || jornada === null || jornada === undefined || jornada === "") {
    return ordenados.map((item) => item.match);
  }
  const numero = Number(jornada);
  return ordenados.filter((item) => item.jornadaNumero === numero).map((item) => item.match);
}

export function calcularTopEstadisticas(
  db,
  ligaId,
  { categoria = "puntos", sexo = "todos", jornada = "todas", limite = 5 } = {},
) {
  if (!db || !ligaId) return [];
  const cat = TOP_CATEGORIES[categoria] || TOP_CATEGORIES.puntos;
  const partidos = matchesFinalizadosDeAlcance(db, ligaId, { jornada });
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
        positivas: 0,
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
    agg.positivas += valDetalle.positivas;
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
      secundario =
        agg.tiros > 0
          ? `${Math.round(efPct)}% EF (${agg.puntos}/${agg.tiros}) · ${agg.partidos} PJ`
          : `${agg.positivas} ACCIONES POS · ${agg.partidos} PJ`;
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
        perdidas: agg.perdidas,
        positivas: agg.positivas,
        valoracion: agg.valoracion,
        efectividadPct: efPct,
      },
    });
  }

  candidatos.sort((a, b) => {
    if (b.valor !== a.valor) return b.valor - a.valor;
    if (b.stats.valoracion !== a.stats.valoracion) return b.stats.valoracion - a.stats.valoracion;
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
      subtituloSugerido: "",
      marcador: "",
      mvps: [],
      jornadaNumero: null,
      matchId: null,
    };
  }

  const partidosLiga = matchesOf(db, ligaId);

  if (modo === "partido") {
    // Solo partidos finalizados ordenados por jornada: evita mostrar planillas
    // reabiertas para edición (en_curso) o mezcladas por fechas reajustadas.
    const finalizados = partidosOrdenadosPorJornada(db, ligaId).filter(
      ({ match }) => match.estado === "finalizado",
    );

    let elegido = null;
    if (matchId) {
      elegido = finalizados.find(({ match }) => match.id === matchId) || null;
    } else {
      const conMvp = finalizados.filter(
        ({ match }) => mvpsDelPartidoPorGenero(db, match.id).length > 0,
      );
      elegido = conMvp[conMvp.length - 1] || finalizados[finalizados.length - 1] || null;
    }

    if (!elegido) {
      return {
        modo: "partido",
        etiqueta: "MVP PARTIDO",
        subtituloSugerido: "",
        marcador: "",
        mvps: [],
        jornadaNumero: null,
        matchId: null,
      };
    }

    const { match, jornadaNumero } = elegido;
    const mvps = mvpsDelPartidoPorGenero(db, match.id);
    const scoreA = matchScore(db, match.id, match.equipo_a_id);
    const scoreB = matchScore(db, match.id, match.equipo_b_id);
    const nameA = teamName(db, match.equipo_a_id);
    const nameB = teamName(db, match.equipo_b_id);
    const marcador = `${nameA} ${scoreA} - ${scoreB} ${nameB}`;
    const etiqueta = `JORNADA ${String(jornadaNumero).padStart(2, "0")}`;

    return {
      modo: "partido",
      etiqueta,
      subtituloSugerido: marcador,
      marcador,
      mvps,
      jornadaNumero,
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
      subtituloSugerido: "",
      marcador: "",
      mvps: [],
      jornadaNumero: null,
      matchId: null,
    };
  }

  const mvps = mvpsDeLaJornadaPorGenero(db, elegida.partidos);
  const etiqueta = `JORNADA ${String(elegida.numero).padStart(2, "0")}`;

  return {
    modo: "jornada",
    etiqueta,
    subtituloSugerido: `${etiqueta} · VALORACIÓN`,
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
      lugarPrincipal: "",
      estado: "vacia",
      partidos: [],
    };
  }

  const getScore = (matchId, teamId) => matchScore(db, matchId, teamId);
  const partidos = elegida.partidos.map((m, idx) => ({
    id: m.id,
    jornadaNumero: elegida.numero,
    numeroPartido: idx + 1,
    equipoAId: m.equipo_a_id,
    equipoBId: m.equipo_b_id,
    equipoA: teamName(db, m.equipo_a_id),
    equipoB: teamName(db, m.equipo_b_id),
    hora: m.hora || "",
    lugar: m.lugar || "",
    estado: m.estado,
    etapa: m.etapa || "",
    resultado: resultadoPartido(m, getScore),
  }));

  return {
    jornadaNumero: elegida.numero,
    etiqueta: `JORNADA ${String(elegida.numero).padStart(2, "0")}`,
    lugarPrincipal: lugarPredominante(elegida.partidos),
    estado: elegida.estado,
    partidos,
  };
}

export function datosFlyerEnVivo(db, ligaId, { matchId = null } = {}) {
  if (!db || !ligaId) {
    return {
      match: null,
      partidosEnCurso: [],
      jornadaNumero: null,
      etiqueta: "EN VIVO",
      equipoA: "",
      equipoB: "",
      scoreA: 0,
      scoreB: 0,
      periodoTexto: "",
      lugar: "",
      hora: "",
      etapa: "",
      destacados: [],
    };
  }

  const enCurso = partidosOrdenadosPorJornada(db, ligaId).filter(
    ({ match }) => match.estado === "en_curso",
  );
  const partidosEnCurso = enCurso.map(({ match, jornadaNumero }) => ({
    id: match.id,
    jornadaNumero,
    equipoA: teamName(db, match.equipo_a_id),
    equipoB: teamName(db, match.equipo_b_id),
  }));

  if (enCurso.length === 0) {
    return {
      match: null,
      partidosEnCurso: [],
      jornadaNumero: null,
      etiqueta: "EN VIVO",
      equipoA: "",
      equipoB: "",
      scoreA: 0,
      scoreB: 0,
      periodoTexto: "",
      lugar: "",
      hora: "",
      etapa: "",
      destacados: [],
    };
  }

  const elegido =
    (matchId ? enCurso.find(({ match }) => match.id === matchId) : null) || enCurso[0];
  const { match, jornadaNumero } = elegido;
  const equipoA = teamName(db, match.equipo_a_id);
  const equipoB = teamName(db, match.equipo_b_id);
  const scoreA = matchScore(db, match.id, match.equipo_a_id);
  const scoreB = matchScore(db, match.id, match.equipo_b_id);

  let periodoTexto = "EN JUEGO";
  if (match.periodo === 1 && match.periodo_estado === "finalizado") {
    periodoTexto = "ENTRETIEMPO";
  } else if (Number(match.periodo) >= 2) {
    periodoTexto = "2DO TIEMPO";
  } else if (Number(match.periodo) === 1) {
    periodoTexto = "1ER TIEMPO";
  }

  const playerMap = new Map((db.players || []).map((p) => [p.id, p]));
  const teamMap = new Map((db.teams || []).map((t) => [t.id, t]));
  const destacados = (db.stats || [])
    .filter((st) => st.partido_id === match.id)
    .map((st) => {
      const player = playerMap.get(st.jugador_id);
      if (!player) return null;
      const detalle = calcularValoracion(st);
      if (!detalle.tieneActividad) return null;
      return {
        player,
        team: teamMap.get(player.equipo_id) || null,
        detalle,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (b.detalle.puntos !== a.detalle.puntos) return b.detalle.puntos - a.detalle.puntos;
      return b.detalle.valoracion - a.detalle.valoracion;
    })
    .slice(0, 3);

  return {
    match,
    partidosEnCurso,
    jornadaNumero,
    etiqueta: `JORNADA ${String(jornadaNumero).padStart(2, "0")}`,
    equipoA,
    equipoB,
    scoreA,
    scoreB,
    periodoTexto,
    lugar: match.lugar || "",
    hora: match.hora || "",
    etapa: match.etapa || "",
    destacados,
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
  matchCruce = null,
  enVivoData = null,
}) {
  const ligaUpper = (ligaNombre || "LIGA DE KORFBALL").toUpperCase();
  const limit = (t) => ({
    titulo: recortarTextoFlyer(t.titulo, FLYER_TEXT_LIMITS.titulo),
    subtitulo: recortarTextoFlyer(t.subtitulo, FLYER_TEXT_LIMITS.subtitulo),
    etiqueta: recortarTextoFlyer(t.etiqueta, FLYER_TEXT_LIMITS.etiqueta),
    pie: recortarTextoFlyer(t.pie, FLYER_TEXT_LIMITS.pie),
  });

  if (tipo === "mvp") {
    const esPartido = mvpData?.modo === "partido";
    return limit({
      titulo: esPartido ? "MVP DEL PARTIDO" : "MVPs DE LA JORNADA",
      subtitulo:
        mvpData?.subtituloSugerido || (esPartido ? ligaUpper : `${ligaUpper} · VALORACIÓN`),
      etiqueta: mvpData?.etiqueta || (esPartido ? "MVP PARTIDO" : "MVP JORNADA"),
      pie: ligaUpper,
    });
  }

  if (tipo === "matchday_cruce" && matchCruce) {
    return limit({
      titulo: "CRUCE DE LA FECHA",
      subtitulo: ligaUpper,
      etiqueta: matchdayData?.etiqueta || "MATCHDAY",
      pie: ligaUpper,
    });
  }

  if (tipo === "matchday") {
    const etiqueta = matchdayData?.etiqueta || "MATCHDAY";
    const sub = [etiqueta, matchdayData?.lugarPrincipal].filter(Boolean).join(" · ") || ligaUpper;
    return limit({
      titulo: "MATCHDAY",
      subtitulo: sub,
      etiqueta,
      pie: ligaUpper,
    });
  }

  if (tipo === "en_vivo") {
    const sub = enVivoData?.match
      ? [enVivoData.periodoTexto, enVivoData.lugar].filter(Boolean).join(" · ")
      : ligaUpper;
    return limit({
      titulo: "PARTIDO EN VIVO",
      subtitulo: sub || ligaUpper,
      etiqueta: enVivoData?.etiqueta || "EN VIVO",
      pie: ligaUpper,
    });
  }

  if (tipo === "promo_identidad") {
    return limit({
      titulo: "ESTADISTIK",
      subtitulo: "DATOS EN VIVO. CADA PARTIDO. CADA JUGADA.",
      etiqueta: "LIVE // TELEMETRY",
      pie: ligaUpper,
    });
  }

  if (tipo === "promo") {
    return limit({
      titulo: "SEGUÍ LA LIGA EN VIVO",
      subtitulo: "TODO EL KORFBALL EN UN SOLO LUGAR",
      etiqueta: "APP OFICIAL",
      pie: ligaUpper,
    });
  }

  const cat = TOP_CATEGORIES[categoria] || TOP_CATEGORIES.puntos;
  const sexoSub =
    sexo === "varon" ? "RAMA MASCULINA" : sexo === "mujer" ? "RAMA FEMENINA" : "RAMA MIXTA";
  const esJornada =
    jornada !== "todas" && jornada !== null && jornada !== undefined && jornada !== "";
  const etiqueta = esJornada ? `JORNADA ${String(jornada).padStart(2, "0")}` : "TEMPORADA";

  return limit({
    titulo: cat.titulo,
    subtitulo: `${ligaUpper} · ${sexoSub}`,
    etiqueta,
    pie: ligaUpper,
  });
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
  extra = "",
} = {}) {
  const partes = [
    "estadistik",
    slugify(tipo),
    slugify(etiqueta),
    slugify(extra),
    slugify(ligaNombre),
    slugify(formato),
  ].filter(Boolean);
  return `${partes.join("-")}.png`;
}
