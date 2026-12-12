import { esNombrePlanilleroValido, limpiarNombrePlanillero, parsePlanilleros } from "./planilleros";

export const OFFICIAL_SIGNATURE_ROLES = [
  "entrenador_a",
  "entrenador_b",
  "arbitro_1",
  "arbitro_2",
  "planillero",
];

const HIDDEN_CATALOG_STORAGE_KEY = "estadistik_hidden_officials_v1";

export function officialCatalogKey(rol, nombre) {
  return `${String(rol || "").trim()}::${limpiarNombrePlanillero(nombre || "").toLowerCase()}`;
}

export function loadHiddenOfficials() {
  try {
    const raw = window.localStorage?.getItem(HIDDEN_CATALOG_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function hideOfficialLocally(rol, nombre) {
  try {
    const hidden = loadHiddenOfficials();
    hidden.add(officialCatalogKey(rol, nombre));
    window.localStorage?.setItem(HIDDEN_CATALOG_STORAGE_KEY, JSON.stringify(Array.from(hidden)));
  } catch {
    // Ignorar errores de almacenamiento local
  }
}

export async function deleteOfficialFromCatalog(supabaseClient, { rol, nombre }) {
  const clean = limpiarNombrePlanillero(nombre || "");
  if (!rol || !clean) return;
  hideOfficialLocally(rol, clean);
  if (!supabaseClient) return;
  try {
    await supabaseClient
      .from("match_officials_catalog")
      .delete()
      .eq("rol", rol)
      .ilike("nombre", clean);
  } catch {
    // Si falla o no existe la tabla, igual queda oculto localmente
  }
}

/**
 * Construye el catálogo deduplicado y ordenado de autoridades a partir de
 * `match_officials_catalog`, `match_signatures` históricos y `matches.planillero_nombre`.
 */
export function buildOfficialsCatalog({
  catalogRows = [],
  signatureRows = [],
  matchRows = [],
  hiddenKeys = null,
} = {}) {
  const sets = {
    planillero: new Map(),
    arbitro: new Map(),
    entrenador: new Map(),
  };
  const hiddenSet =
    hiddenKeys instanceof Set
      ? hiddenKeys
      : Array.isArray(hiddenKeys)
        ? new Set(hiddenKeys)
        : loadHiddenOfficials();

  const add = (rol, rawName) => {
    const clean = limpiarNombrePlanillero(rawName || "");
    if (!esNombrePlanilleroValido(clean)) return;
    if (hiddenSet.has(officialCatalogKey(rol, clean))) return;
    const key = clean.toLowerCase();
    if (!sets[rol].has(key)) sets[rol].set(key, clean);
  };

  for (const row of catalogRows || []) {
    if (row?.rol in sets) add(row.rol, row.nombre);
  }

  for (const row of signatureRows || []) {
    if (row?.rol === "planillero") add("planillero", row.nombre_firmante);
    else if (row?.rol === "arbitro_1" || row?.rol === "arbitro_2") {
      add("arbitro", row.nombre_firmante);
    } else if (row?.rol === "entrenador_a" || row?.rol === "entrenador_b") {
      add("entrenador", row.nombre_firmante);
    }
  }

  for (const row of matchRows || []) {
    for (const nombre of parsePlanilleros(row?.planillero_nombre || "")) {
      add("planillero", nombre);
    }
  }

  const sortList = (m) => Array.from(m.values()).sort((a, b) => a.localeCompare(b, "es"));
  return {
    planillero: sortList(sets.planillero),
    arbitro: sortList(sets.arbitro),
    entrenador: sortList(sets.entrenador),
  };
}

/**
 * Ordena las filas de firmas oficiales en el orden estándar (DTs, árbitros, planillero).
 */
export function sortOfficialSignatureRows(rows = []) {
  return [...(rows || [])].sort(
    (a, b) => OFFICIAL_SIGNATURE_ROLES.indexOf(a?.rol) - OFFICIAL_SIGNATURE_ROLES.indexOf(b?.rol),
  );
}

/**
 * Arma la URL hacia la app externa de firmas digitales (`korfball-planillas`).
 * En desarrollo local (`localhost` / `127.0.0.1`) apunta por defecto al puerto `5175`
 * si no se definió `VITE_PLANILLAS_URL`.
 */
export function buildPlanillasAppUrl(matchId, baseUrl) {
  const isLocal =
    typeof window !== "undefined" &&
    (window.location?.hostname === "localhost" || window.location?.hostname === "127.0.0.1");
  const defaultBase = isLocal
    ? `http://${window.location.hostname}:5175`
    : "https://korfball-planillas.vercel.app";
  const base = (baseUrl || defaultBase).replace(/\/+$/, "");
  if (!matchId) return base;
  return `${base}?match=${encodeURIComponent(matchId)}`;
}
