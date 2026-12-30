import { esNombrePlanilleroValido, limpiarNombrePlanillero, parsePlanilleros } from "./planilleros";

export const OFFICIAL_SIGNATURE_ROLES = [
  "entrenador_a",
  "entrenador_b",
  "arbitro_1",
  "arbitro_2",
  "planillero",
];

export const REQUIRED_OFFICIAL_SIGNATURE_ROLES = ["arbitro_1", "planillero"];

/**
 * Verifica que todas las autoridades cargadas (planillero, árbitro principal,
 * y DTs / árbitro asistente si fueron cargados) tengan su firma registrada y vigente.
 */
export function areOfficialSignaturesComplete(rows = []) {
  const byRol = new Map((rows || []).map((r) => [r?.rol, r]));
  for (const rol of REQUIRED_OFFICIAL_SIGNATURE_ROLES) {
    const row = byRol.get(rol);
    if (!row || !row.firma_data_url || row.habilitado_re_firma) return false;
  }
  for (const rol of ["entrenador_a", "entrenador_b", "arbitro_2"]) {
    const row = byRol.get(rol);
    if (row && (!row.firma_data_url || row.habilitado_re_firma)) return false;
  }
  return true;
}

const HIDDEN_CATALOG_STORAGE_KEY = "estadistik_hidden_officials_v1";

/**
 * Clave canónica insensible a tildes, mayúsculas y orden de palabras
 * (ej. "Juan Pérez" y "Pérez Juan" producen la misma clave).
 */
export function canonicalPersonKey(nombre = "") {
  return limpiarNombrePlanillero(nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .sort()
    .join(" ");
}

export function hasSamePerson(lista = [], nombre = "") {
  const target = canonicalPersonKey(nombre);
  if (!target) return false;
  return (lista || []).some((item) => canonicalPersonKey(item) === target);
}

export function officialCatalogKey(rol, nombre) {
  return `${String(rol || "").trim()}::${canonicalPersonKey(nombre)}`;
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
    const key = canonicalPersonKey(clean);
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
export function buildPlanillasAppUrl(matchId, baseUrl, ssoToken = "") {
  const host = typeof window !== "undefined" ? window.location?.hostname : "";
  const port = typeof window !== "undefined" ? window.location?.port : "";
  const isLocal = host === "localhost" || host === "127.0.0.1" || port === "5174";
  const defaultBase = isLocal
    ? `http://${host || "localhost"}:5175`
    : "https://korfball-planillas.vercel.app";
  const base = (baseUrl || defaultBase).replace(/\/+$/, "");
  const query = matchId ? `?match=${encodeURIComponent(matchId)}` : "";
  const hash =
    typeof ssoToken === "string" && ssoToken ? `#sso_token=${encodeURIComponent(ssoToken)}` : "";
  return `${base}${query}${hash}`;
}

/**
 * Abre la app de firmas (`korfball-planillas`) usando un token OTP de un solo uso
 * generado por la Edge Function `planillas-sso` (sin exponer refresh_token en la URL).
 */
export async function openPlanillasWithSso({ matchId = "", supabase, baseUrl } = {}) {
  const popup = typeof window !== "undefined" ? window.open("", "_blank") : null;
  if (popup) {
    try {
      popup.opener = null;
    } catch {
      // ignorar si el navegador restringe la propiedad
    }
  }

  let ssoToken = "";
  let ssoError = "";
  if (supabase?.functions?.invoke) {
    try {
      const { data, error } = await supabase.functions.invoke("planillas-sso");
      if (error) {
        let msg = error.message || "No se pudo generar el acceso directo a firmas.";
        if (error.context && typeof error.context.json === "function") {
          try {
            const parsed = await error.context.json();
            if (parsed?.error) msg = parsed.error;
          } catch {
            // mantener mensaje base
          }
        }
        ssoError = msg;
      } else if (data?.token_hash) {
        ssoToken = String(data.token_hash);
      } else if (data?.error) {
        ssoError = String(data.error);
      }
    } catch (err) {
      ssoError = err?.message || "No se pudo generar el acceso directo a firmas.";
    }
  }

  const targetUrl = buildPlanillasAppUrl(matchId, baseUrl, ssoToken);
  if (popup && !popup.closed) {
    popup.location.href = targetUrl;
  } else if (typeof window !== "undefined") {
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  }
  return { url: targetUrl, authenticated: Boolean(ssoToken), error: ssoError };
}
