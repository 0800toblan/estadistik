import { supabase } from "./supabase";

// Columnas de cada tabla. Si sumás una métrica nueva en STAT_FIELDS (constants.js),
// agregá también la columna en "stats" acá y en una migración SQL nueva.
// schemaMigrations.test.js verifica que todas existan en supabase/migrations.
export const COLUMNS = {
  leagues: ["id", "nombre", "organizador_id"],
  teams: ["id", "liga_id", "nombre"],
  players: ["id", "equipo_id", "nombre", "numero", "sexo"],
  matches: [
    "id",
    "liga_id",
    "equipo_a_id",
    "equipo_b_id",
    "fecha",
    "hora",
    "lugar",
    "ronda",
    "fase",
    "zona",
    "etapa",
    "estado",
    "resultado_equipo_a",
    "resultado_equipo_b",
    "cambios_a",
    "cambios_b",
    "hora_inicio_real",
    "reloj_segundos",
    "reloj_corriendo",
    "reloj_actualizado_en",
    "periodo",
    "periodo_estado",
    "periodo_base_segundos",
    "timer_etapa",
    "timer_duracion_seg",
    "timer_restante_seg",
    "timer_etapas_restante",
    "timeout_activo",
    "timeout_inicio_en",
    "timeout_duracion_seg",
    "timeout_equipo_id",
    "timer_version",
    "timer_actualizado_por",
    "planillero_nombre",
  ],
  stats: [
    "id",
    "partido_id",
    "jugador_id",
    "dorsal",
    "en_cancha",
    "zona",
    "puntos",
    "asistencias",
    "rebotes",
    "tiros",
    "robos",
    "perdidas",
    "free_pass",
    "penales",
    "amarillas",
    "rojas",
  ],
};
const TABLES = Object.keys(COLUMNS); // orden: padres primero

// Valores por defecto de las columnas que no aceptan null.
const DEFAULTS = {
  fase: "liga",
  cambios_a: 0,
  cambios_b: 0,
  reloj_segundos: 0,
  reloj_corriendo: false,
  periodo: 1,
  periodo_estado: "pendiente",
  periodo_base_segundos: 0,
  timer_etapa: "WARMUP",
  timer_duracion_seg: 900,
  timer_restante_seg: 900,
  timeout_activo: false,
  timeout_duracion_seg: 60,
  timer_version: 0,
  en_cancha: false,
  free_pass: 0,
  penales: 0,
  amarillas: 0,
  rojas: 0,
};
const pick = (row, cols) => Object.fromEntries(cols.map((c) => [c, row[c] ?? DEFAULTS[c] ?? null]));
const same = (a, b) => !!b && Object.keys(a).every((k) => a[k] === b[k]);

// Carga todo en la misma forma que usaba la app: { leagues, teams, players, matches, stats }
// Supabase corta cada respuesta en 1000 filas, así que se lee por páginas hasta traer todo.
const PAGE = 1000;
export async function loadDb() {
  const out = {};
  for (const t of TABLES) {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from(t)
        .select("*")
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...data.map((r) => pick(r, COLUMNS[t])));
      if (data.length < PAGE) break;
    }
    out[t] = rows;
  }
  return out;
}

// Guarda solo lo que cambió entre dos fotos de la base (altas/ediciones y bajas).
export async function saveDiff(prev, next) {
  const before = prev || { leagues: [], teams: [], players: [], matches: [], stats: [] };

  for (const t of TABLES) {
    const old = new Map((before[t] || []).map((r) => [r.id, pick(r, COLUMNS[t])]));
    let changed = (next[t] || [])
      .map((r) => pick(r, COLUMNS[t]))
      .filter((r) => !same(r, old.get(r.id)));

    if (t === "stats" && changed.length > 0) {
      const dedup = new Map();
      for (const r of changed) dedup.set(`${r.partido_id}:${r.jugador_id}`, r);
      changed = Array.from(dedup.values());
    }

    const upsertOpts = t === "stats" ? { onConflict: "partido_id,jugador_id" } : undefined;

    // Postgres evalúa la política de INSERT también cuando un upsert solo
    // actualiza una fila que ya existe. En leagues el alta es solo para admin,
    // pero el organizador sí puede editar la suya: las ediciones van con update
    // y las altas con insert, para no chocar con esa política.
    if (t === "leagues") {
      const editadas = changed.filter((r) => old.has(r.id));
      const nuevas = changed.filter((r) => !old.has(r.id));
      for (const row of editadas) {
        const { error } = await supabase.from(t).update(row).eq("id", row.id);
        if (error) throw error;
      }
      if (nuevas.length > 0) {
        const { error } = await supabase.from(t).insert(nuevas);
        if (error) throw error;
      }
      continue;
    }

    for (let i = 0; i < changed.length; i += 500) {
      const { error } = await supabase.from(t).upsert(changed.slice(i, i + 500), upsertOpts);
      if (error) throw error;
    }
  }

  for (const t of [...TABLES].reverse()) {
    const keep = new Set((next[t] || []).map((r) => r.id));
    const removed = (before[t] || []).map((r) => r.id).filter((id) => !keep.has(id));
    for (let i = 0; i < removed.length; i += 50) {
      const { error } = await supabase
        .from(t)
        .delete()
        .in("id", removed.slice(i, i + 50));
      if (error) throw error;
    }
  }
}
