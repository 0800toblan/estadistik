import { STAT_FIELDS, EXTRA_FIELDS, POR_ZONA, POR_SEXO, TEAM_SEED } from "./constants";
import { porNombre } from "./formatters";

export const uid = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const elegirZona = (enCancha, sexo) => {
  const cuenta = (z, sx) => enCancha.filter((x) => x.zona === z && (!sx || x.sexo === sx)).length;
  const hayLugar = (z) => cuenta(z) < POR_ZONA && (!sexo || cuenta(z, sexo) < POR_SEXO);
  if (hayLugar("ataque")) return "ataque";
  if (hayLugar("defensa")) return "defensa";
  return cuenta("ataque") <= cuenta("defensa") ? "ataque" : "defensa";
};

export const esErrorDePermiso = (e) =>
  e?.status === 401 ||
  e?.status === 403 ||
  e?.code === "42501" ||
  /jwt|row-level security|permission denied/i.test(e?.message || "");

export const explicarError = (e) => {
  if (esErrorDePermiso(e))
    return "No tenés permiso para esta acción o tu sesión venció. Revisá tu rol o volvé a iniciar sesión.";
  if (/failed to fetch|network|load failed/i.test(e?.message || ""))
    return "Sin conexión. Se reintenta solo cuando vuelva internet.";
  return `Error de la base de datos: ${e?.message || "desconocido"}.`;
};

export const emptyStat = (partidoId, jugadorId) => {
  const s = {
    id: uid("s"),
    partido_id: partidoId,
    jugador_id: jugadorId,
    dorsal: null,
    en_cancha: false,
    zona: null,
  };
  STAT_FIELDS.forEach((f) => {
    s[f.key] = 0;
  });
  EXTRA_FIELDS.forEach((k) => {
    s[k] = 0;
  });
  return s;
};

export const readStat = (s) => {
  if (!s) {
    const e = { en_cancha: false, zona: null };
    STAT_FIELDS.forEach((f) => {
      e[f.key] = 0;
    });
    EXTRA_FIELDS.forEach((k) => {
      e[k] = 0;
    });
    return e;
  }
  const out = { ...s, en_cancha: !!s.en_cancha, zona: s.zona ?? null };
  STAT_FIELDS.forEach((f) => {
    if (typeof out[f.key] !== "number") out[f.key] = 0;
  });
  EXTRA_FIELDS.forEach((k) => {
    if (typeof out[k] !== "number") out[k] = 0;
  });
  if (typeof s.tiros !== "number") out.tiros = s.puntos || 0;
  return out;
};

export const estaExpulsado = (s) => (s?.rojas || 0) > 0 || (s?.amarillas || 0) >= 2;
export const efectividad = (puntos, tiros) => (tiros > 0 ? (puntos / tiros) * 100 : 0);

export const teamName = (db, id) => db?.teams?.find((t) => t.id === id)?.nombre || "—";
export const teamsOf = (db, ligaId) =>
  (db?.teams || []).filter((t) => t.liga_id === ligaId).sort(porNombre);
export const matchesOf = (db, ligaId) => (db?.matches || []).filter((m) => m.liga_id === ligaId);

export function matchScore(db, matchId, teamId) {
  if (!db || !db.players || !db.stats) return 0;
  const pIds = new Set(db.players.filter((p) => p.equipo_id === teamId).map((p) => p.id));
  return db.stats
    .filter((s) => s.partido_id === matchId && pIds.has(s.jugador_id))
    .reduce((acc, s) => acc + (s.puntos || 0), 0);
}

export const resumenStats = (x) => {
  const partes = [];
  if (x.puntos) partes.push(`${x.puntos} pts`);
  if (x.tiros) partes.push(`tiros ${x.puntos}/${x.tiros}`);
  [
    [x.asistencias, "as"],
    [x.rebotes, "reb"],
    [x.robos, "rob"],
    [x.perdidas, "pér"],
    [x.free_pass, "FP"],
    [x.penales, "pen"],
  ].forEach(([n, l]) => {
    if (n) partes.push(`${n} ${l}`);
  });
  return partes.length ? partes.join(" · ") : "Sin acciones";
};

export const seedDb = () => {
  const ligaId = uid("l");
  return {
    leagues: [{ id: ligaId, nombre: "Liga Bonaerense de Korfball", organizador_id: null }],
    teams: TEAM_SEED.map((nombre) => ({ id: uid("t"), nombre, liga_id: ligaId })),
    players: [],
    matches: [],
    stats: [],
  };
};

export const migrate = (db) => {
  if (!db) return seedDb();
  const next = {
    leagues: Array.isArray(db.leagues) ? db.leagues : [],
    teams: Array.isArray(db.teams) ? db.teams : [],
    players: Array.isArray(db.players) ? db.players : [],
    matches: Array.isArray(db.matches) ? db.matches : [],
    stats: Array.isArray(db.stats) ? db.stats : [],
  };
  if (next.leagues.length === 0) {
    const ligaId = uid();
    next.leagues = [{ id: ligaId, nombre: "Liga Bonaerense de Korfball", organizador_id: null }];
    next.teams = next.teams.map((t) => ({ ...t, liga_id: t.liga_id || ligaId }));
  }
  const fallback = next.leagues[0].id;
  next.teams = next.teams.map((t) => ({ ...t, liga_id: t.liga_id || fallback }));
  next.matches = next.matches.map((m) => ({
    ...m,
    liga_id: m.liga_id || next.teams.find((t) => t.id === m.equipo_a_id)?.liga_id || fallback,
  }));
  return next;
};
