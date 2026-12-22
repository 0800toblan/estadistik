// Constantes y utilidades puras para el apoyo vía Monedita

export const DONATION_URL = "https://monedita.ar/estadistik";
export const DONATION_SNOOZE_KEY = "estadistik.donation.snoozeUntil";
export const DONATION_DEFAULT_SNOOZE_HOURS = 24;

export const DONATION_COPY = {
  flyer: {
    badge: "FLYER_DESCARGADO // MONEDITA",
    title: "¡Flyer listo para compartir!",
    subtitle:
      "¿Te sirvió para difundir la fecha? Dejá una Monedita para bancar el hosting, la base de datos y el dominio 🧉",
  },
  stats: {
    badge: "CSV_EXPORTADO // MONEDITA",
    title: "¡Estadísticas descargadas!",
    subtitle:
      "¿Te sirvieron los datos de la liga? Dejá una Monedita para bancar los servidores y el dominio 🧉",
  },
  planilla: {
    badge: "PLANILLA_A4 // MONEDITA",
    title: "¡Planilla A4 lista!",
    subtitle:
      "¿Te ahorró tiempo en la mesa? Dejá una Monedita para bancar el hosting, la base de datos y el dominio 🧉",
  },
  general: {
    badge: "PROYECTO_INDEPENDIENTE // MONEDITA",
    title: "Bancá a ESTADISTIK",
    subtitle: "Hecho a pulmón —y a puro mate 🧉— por y para la comunidad del korfball.",
  },
};

export function getDonationStorage() {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function getDonationCopy(source) {
  return DONATION_COPY[source] || DONATION_COPY.general;
}

export function canShowDonationSplash(now = Date.now(), storage = getDonationStorage()) {
  if (!storage) return true;
  try {
    const raw = storage.getItem(DONATION_SNOOZE_KEY);
    if (!raw) return true;
    const snoozeUntil = Number(raw);
    if (!Number.isFinite(snoozeUntil)) return true;
    return snoozeUntil <= now;
  } catch {
    return true;
  }
}

export function snoozeDonationSplash(
  hours = DONATION_DEFAULT_SNOOZE_HOURS,
  now = Date.now(),
  storage = getDonationStorage(),
) {
  const safeHours = Number.isFinite(hours) && hours > 0 ? hours : DONATION_DEFAULT_SNOOZE_HOURS;
  const until = now + safeHours * 3600 * 1000;
  try {
    storage?.setItem(DONATION_SNOOZE_KEY, String(until));
  } catch {
    // ignorar errores de cuota o modo privado
  }
  return until;
}

export function clearDonationSnooze(storage = getDonationStorage()) {
  try {
    storage?.removeItem(DONATION_SNOOZE_KEY);
  } catch {
    // ignorar
  }
}
