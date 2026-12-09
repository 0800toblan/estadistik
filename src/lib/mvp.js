// Lógica pura de Valoración (Opción 2: +1 positivas, -1 negativas, ajuste por efectividad)
// y selección de MVP varón y mujer del partido y de la jornada.

import { SEXO } from "./constants";
import { agruparJornadas } from "./jornadas";
import { estaExpulsado, matchesOf, readStat } from "./helpers";

export const MIN_TIROS_EFECTIVIDAD = 4;

export const REGLAS_VALORACION = [
  { tipo: "pos", etiqueta: "Positivas (+1 c/u)", detalle: "Gol, Asistencia, Rebote, Recuperación" },
  {
    tipo: "neg",
    etiqueta: "Negativas (-1 c/u)",
    detalle: "Pérdida, Free pass, Penal, Amarilla, Roja",
  },
  {
    tipo: "ef",
    etiqueta: `Efectividad (mín. ${MIN_TIROS_EFECTIVIDAD} tiros)`,
    detalle: "≥40%: +2 · 25–39%: +1 · 15–24%: 0 · <15%: -1",
  },
  {
    tipo: "desempate",
    etiqueta: "Desempate y elegibilidad",
    detalle:
      "Un MVP varón y una MVP mujer (el mejor primero). Desempate: goles → efectividad → menos negativas. Expulsados excluidos.",
  },
];

export function ajusteEfectividad(puntos, tiros) {
  const t = Math.max(0, Number(tiros) || 0);
  const p = Math.max(0, Number(puntos) || 0);
  if (t < MIN_TIROS_EFECTIVIDAD) return 0;
  const pct = (p / t) * 100;
  if (pct >= 40) return 2;
  if (pct >= 25) return 1;
  if (pct >= 15) return 0;
  return -1;
}

export function calcularValoracion(rawStat) {
  const s = readStat(rawStat);
  const positivas = s.puntos + s.asistencias + s.rebotes + s.robos;
  const negativas = s.perdidas + s.free_pass + s.penales + s.amarillas + s.rojas;
  const ajuste = ajusteEfectividad(s.puntos, s.tiros);
  const valoracion = positivas - negativas + ajuste;
  const efectividadPct = s.tiros > 0 ? (s.puntos / s.tiros) * 100 : 0;
  const expulsado = estaExpulsado(s);
  const tieneActividad = positivas > 0 || negativas > 0 || s.tiros > 0;

  return {
    valoracion,
    positivas,
    negativas,
    ajuste,
    efectividadPct,
    puntos: s.puntos,
    tiros: s.tiros,
    asistencias: s.asistencias,
    rebotes: s.rebotes,
    recuperaciones: s.robos,
    perdidas: s.perdidas,
    freePass: s.free_pass,
    penales: s.penales,
    amarillas: s.amarillas,
    rojas: s.rojas,
    expulsado,
    tieneActividad,
  };
}

export function compararCandidatosMvp(a, b) {
  if (b.valoracion !== a.valoracion) return b.valoracion - a.valoracion;
  if (b.puntos !== a.puntos) return b.puntos - a.puntos;
  if (b.efectividadPct !== a.efectividadPct) return b.efectividadPct - a.efectividadPct;
  return a.negativas - b.negativas;
}

export function mvpDelPartido(db, matchId, sexo = null) {
  if (!db || !matchId) return null;
  const playerMap = new Map((db.players || []).map((p) => [p.id, p]));
  const teamMap = new Map((db.teams || []).map((t) => [t.id, t]));

  const candidatos = [];
  for (const st of db.stats || []) {
    if (st.partido_id !== matchId) continue;
    const detalle = calcularValoracion(st);
    if (!detalle.tieneActividad || detalle.expulsado) continue;
    const player = playerMap.get(st.jugador_id);
    if (!player) continue;
    if (sexo && player.sexo !== sexo) continue;
    const team = teamMap.get(player.equipo_id) || null;
    candidatos.push({ player, team, stat: st, detalle });
  }

  if (candidatos.length === 0) return null;
  candidatos.sort((x, y) => compararCandidatosMvp(x.detalle, y.detalle));
  return candidatos[0];
}

function ordenarPorGenero(varon, mujer) {
  const lista = [];
  if (varon) {
    lista.push({ sexo: "varon", etiquetaSexo: `${SEXO.varon.sim} VARÓN`, ...varon });
  }
  if (mujer) {
    lista.push({ sexo: "mujer", etiquetaSexo: `${SEXO.mujer.sim} MUJER`, ...mujer });
  }
  lista.sort((x, y) => compararCandidatosMvp(x.detalle, y.detalle));
  return lista;
}

export function mvpsDelPartidoPorGenero(db, matchId) {
  if (!db || !matchId) return [];
  return ordenarPorGenero(mvpDelPartido(db, matchId, "varon"), mvpDelPartido(db, matchId, "mujer"));
}

export function mvpDeLaJornada(db, partidos = [], sexo = null) {
  if (!db || partidos.length === 0) return null;
  const jugados = partidos.filter((m) => m?.estado === "finalizado" || m?.estado === "en_curso");
  if (jugados.length === 0) return null;

  let mejor = null;
  for (const match of jugados) {
    const candidato = mvpDelPartido(db, match.id, sexo);
    if (!candidato) continue;
    if (!mejor || compararCandidatosMvp(candidato.detalle, mejor.detalle) < 0) {
      mejor = { ...candidato, match };
    }
  }
  return mejor;
}

export function mvpsDeLaJornadaPorGenero(db, partidos = []) {
  return ordenarPorGenero(
    mvpDeLaJornada(db, partidos, "varon"),
    mvpDeLaJornada(db, partidos, "mujer"),
  );
}

export function mvpsPorJornada(db, ligaId) {
  if (!db || !ligaId) return [];
  const jornadas = agruparJornadas(matchesOf(db, ligaId));
  return jornadas
    .map((j) => ({
      jornada: j.numero,
      fecha: j.fecha,
      estado: j.estado,
      mvps: mvpsDeLaJornadaPorGenero(db, j.partidos),
    }))
    .filter((item) => item.mvps.length > 0);
}
