// Utilidades puras para acceso por QR y permisos por cantidad de logins (1, 2 o 3).

export const QR_SCOPES = {
  full: {
    scope: "full",
    shortLabel: "MESA COMPLETA",
    badge: "QR COMPLETO",
    description: "Controla Local, Visitante y Cronómetro.",
  },
  mesa: {
    scope: "mesa",
    shortLabel: "PLANILLERO",
    badge: "QR PLANILLERO",
    description: "Carga Local y Visitante (reloj en solo lectura).",
  },
  local: {
    scope: "local",
    shortLabel: "LOCAL",
    badge: "QR LOCAL",
    description: "Carga únicamente al equipo Local (reloj en solo lectura).",
  },
  visitante: {
    scope: "visitante",
    shortLabel: "VISITANTE",
    badge: "QR VISITANTE",
    description: "Carga únicamente al equipo Visitante (reloj en solo lectura).",
  },
  reloj: {
    scope: "reloj",
    shortLabel: "CRONOMETRISTA",
    badge: "QR RELOJ",
    description: "Controla reloj, períodos, minutos y rotación.",
  },
  firmas_local: {
    scope: "firmas_local",
    shortLabel: "FIRMAS LOCAL",
    badge: "QR FIRMAS LOCAL",
    description: "Permite al equipo Local hacer firmar a sus jugadores.",
  },
  firmas_visitante: {
    scope: "firmas_visitante",
    shortLabel: "FIRMAS VISITANTE",
    badge: "QR FIRMAS VISITANTE",
    description: "Permite al equipo Visitante hacer firmar a sus jugadores.",
  },
};

export const QR_LOGIN_MODES = [
  {
    mode: "1",
    title: "1 LOGIN · MESA ÚNICA",
    subtitle: "Un solo dispositivo carga ambos equipos y controla el reloj.",
    slots: [{ scope: "full", label: "Mesa única (Todo)" }],
  },
  {
    mode: "2",
    title: "2 LOGINS · PLANILLERO + RELOJ",
    subtitle: "Un planillero carga Local/Visitante y un cronometrista maneja el tiempo.",
    slots: [
      { scope: "mesa", label: "Planillero (Local + Visitante)" },
      { scope: "reloj", label: "Cronometrista (Reloj)" },
    ],
  },
  {
    mode: "3",
    title: "3 LOGINS · LOCAL + VISITANTE + RELOJ",
    subtitle: "Un dispositivo por cada equipo y un tercero exclusivo para el tiempo.",
    slots: [
      { scope: "local", label: "Planillero Local" },
      { scope: "visitante", label: "Planillero Visitante" },
      { scope: "reloj", label: "Cronometrista (Reloj)" },
    ],
  },
];

/**
 * Calcula los permisos efectivos de UI para un usuario en un partido dado.
 * - Si no es sesión QR (`!isQrSession`), mantiene acceso completo si `baseCanEdit` es true.
 * - Si es sesión QR (`isQrSession`), restringe al `qrMatchId` y al `qrScope`.
 */
export function resolveMatchPermissions({
  matchId,
  baseCanEdit = false,
  isQrSession = false,
  qrMatchId = null,
  qrScope = "",
}) {
  if (!isQrSession) {
    return {
      canEditAny: Boolean(baseCanEdit),
      canEditLocal: Boolean(baseCanEdit),
      canEditVisitante: Boolean(baseCanEdit),
      canEditTimer: Boolean(baseCanEdit),
      canEditPreMatch: Boolean(baseCanEdit),
      lockedSide: null, // null | "L" | "V"
      timerOnlyMode: false,
      effectiveScope: baseCanEdit ? "full" : "viewer",
    };
  }

  const sameMatch = Boolean(matchId && qrMatchId && matchId === qrMatchId);
  if (!sameMatch) {
    return {
      canEditAny: false,
      canEditLocal: false,
      canEditVisitante: false,
      canEditTimer: false,
      canEditPreMatch: false,
      lockedSide: null,
      timerOnlyMode: false,
      effectiveScope: "viewer",
    };
  }

  switch (qrScope) {
    case "full":
      return {
        canEditAny: true,
        canEditLocal: true,
        canEditVisitante: true,
        canEditTimer: true,
        canEditPreMatch: true,
        lockedSide: null,
        timerOnlyMode: false,
        effectiveScope: "full",
      };
    case "mesa":
      return {
        canEditAny: true,
        canEditLocal: true,
        canEditVisitante: true,
        canEditTimer: false,
        canEditPreMatch: true,
        lockedSide: null,
        timerOnlyMode: false,
        effectiveScope: "mesa",
      };
    case "local":
      return {
        canEditAny: true,
        canEditLocal: true,
        canEditVisitante: false,
        canEditTimer: false,
        canEditPreMatch: false,
        lockedSide: "L",
        timerOnlyMode: false,
        effectiveScope: "local",
      };
    case "visitante":
      return {
        canEditAny: true,
        canEditLocal: false,
        canEditVisitante: true,
        canEditTimer: false,
        canEditPreMatch: false,
        lockedSide: "V",
        timerOnlyMode: false,
        effectiveScope: "visitante",
      };
    case "reloj":
      return {
        canEditAny: true,
        canEditLocal: false,
        canEditVisitante: false,
        canEditTimer: true,
        canEditPreMatch: false,
        lockedSide: null,
        timerOnlyMode: true,
        effectiveScope: "reloj",
      };
    default:
      return {
        canEditAny: false,
        canEditLocal: false,
        canEditVisitante: false,
        canEditTimer: false,
        canEditPreMatch: false,
        lockedSide: null,
        timerOnlyMode: false,
        effectiveScope: "viewer",
      };
  }
}

export function generateRandomQrToken() {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(raw) {
  const bytes = new TextEncoder().encode(String(raw || ""));
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function buildQrMatchUrl(origin, _matchId, token) {
  const base = String(origin || "").replace(/\/+$/, "");
  return `${base}/?qr=${encodeURIComponent(token)}`;
}

export function buildPlanillasQrUrl(matchId, token, lanOrigin = "", planillasBaseUrl = "") {
  let base = String(planillasBaseUrl || "")
    .trim()
    .replace(/\/+$/, "");
  if (!base) {
    const cleanLan = String(lanOrigin || "")
      .trim()
      .replace(/\/+$/, "");
    if (cleanLan) {
      try {
        const u = new URL(cleanLan);
        base = `${u.protocol}//${u.hostname}:5175`;
      } catch {
        base = "";
      }
    }
  }
  if (!base) {
    const host = typeof window !== "undefined" ? window.location?.hostname : "";
    const port = typeof window !== "undefined" ? window.location?.port : "";
    const isLocal = host === "localhost" || host === "127.0.0.1" || port === "5174";
    base = isLocal ? `http://${host || "localhost"}:5175` : "https://korfball-planillas.vercel.app";
  }
  return `${base}?match=${encodeURIComponent(matchId)}&qr=${encodeURIComponent(token)}`;
}

export function isLocalhostOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(String(origin || "").trim());
}

export function resolveQrBaseOrigin(windowOrigin, devLanOrigin = "", savedOrigin = "") {
  const cleanWin = String(windowOrigin || "").replace(/\/+$/, "");
  if (!isLocalhostOrigin(cleanWin)) return cleanWin;
  const cleanSaved = String(savedOrigin || "")
    .trim()
    .replace(/\/+$/, "");
  if (cleanSaved) return cleanSaved;
  const cleanLan = String(devLanOrigin || "")
    .trim()
    .replace(/\/+$/, "");
  return cleanLan || cleanWin;
}
