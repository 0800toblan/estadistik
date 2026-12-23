// Constantes y utilidades puras para el apoyo vía Monedita

export const DONATION_URL = "https://monedita.ar/estadistik";
export const DONATION_SNOOZE_KEY = "estadistik.donation.snoozeUntil";
export const DONATION_INTERACTIONS_KEY = "estadistik.donation.interactions";
export const DONATION_COOLDOWN_KEY = "estadistik.donation.interactionCooldownUntil";
export const DONATION_DEFAULT_SNOOZE_HOURS = 24;
export const DONATION_INTERACTION_THRESHOLD = 10;
export const DONATION_INTERACTION_COOLDOWN_DAYS = 7;
export const DONATION_DONATED_COOLDOWN_DAYS = 30;
export const DONATION_TRACKABLE_VIEWS = new Set([
  "home",
  "matches",
  "standings",
  "teams",
  "stats",
  "tournament",
  "leagues",
]);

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
  interactions: {
    badge: "COMUNIDAD_KORFBALL // MONEDITA",
    title: "¿Te está sirviendo ESTADISTIK?",
    subtitle:
      "Es un proyecto independiente hecho a pulmón —y a puro mate 🧉— para la comunidad. Con una Monedita bancás el hosting, la base de datos y el dominio.",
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

export function isViewEligibleForInteraction(
  viewName,
  { canWriteAny = false, isQrSession = false, isTvMode = false, privacyGateOpen = false } = {},
) {
  if (isQrSession || isTvMode || privacyGateOpen) return false;
  if (viewName === "match") return !canWriteAny;
  return DONATION_TRACKABLE_VIEWS.has(viewName);
}

export function isSafeMomentToShowInteractionSplash(
  viewName,
  {
    isQrSession = false,
    isTvMode = false,
    privacyGateOpen = false,
    privacyReviewOpen = false,
    alreadyOpen = false,
  } = {},
) {
  if (isQrSession || isTvMode || privacyGateOpen || privacyReviewOpen || alreadyOpen) return false;
  if (viewName === "match") return false;
  return DONATION_TRACKABLE_VIEWS.has(viewName);
}

export function readInteractionCount(storage = getDonationStorage()) {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(DONATION_INTERACTIONS_KEY);
    if (!raw) return 0;
    const count = Number.parseInt(raw, 10);
    if (!Number.isFinite(count) || count < 0) return 0;
    return count;
  } catch {
    return 0;
  }
}

export function resetInteractionCount(storage = getDonationStorage()) {
  try {
    storage?.removeItem(DONATION_INTERACTIONS_KEY);
  } catch {
    // ignorar
  }
}

export function canShowInteractionDonationSplash(now = Date.now(), storage = getDonationStorage()) {
  if (!canShowDonationSplash(now, storage)) return false;
  if (!storage) return true;
  try {
    const raw = storage.getItem(DONATION_COOLDOWN_KEY);
    if (!raw) return true;
    const cooldownUntil = Number(raw);
    if (!Number.isFinite(cooldownUntil)) return true;
    return cooldownUntil <= now;
  } catch {
    return true;
  }
}

export function recordDonationInteraction({
  now = Date.now(),
  storage = getDonationStorage(),
  threshold = DONATION_INTERACTION_THRESHOLD,
} = {}) {
  if (!canShowInteractionDonationSplash(now, storage)) {
    return { count: 0, reached: false };
  }
  const safeThreshold =
    Number.isFinite(threshold) && threshold > 0
      ? Math.floor(threshold)
      : DONATION_INTERACTION_THRESHOLD;
  const next = readInteractionCount(storage) + 1;
  try {
    storage?.setItem(DONATION_INTERACTIONS_KEY, String(next));
  } catch {
    // ignorar errores de cuota o modo privado
  }
  return { count: next, reached: next >= safeThreshold };
}

function setInteractionCooldownDays(cooldownDays, now, storage) {
  const safeDays =
    Number.isFinite(cooldownDays) && cooldownDays > 0
      ? cooldownDays
      : DONATION_INTERACTION_COOLDOWN_DAYS;
  const until = now + safeDays * 24 * 3600 * 1000;
  resetInteractionCount(storage);
  try {
    storage?.setItem(DONATION_COOLDOWN_KEY, String(until));
  } catch {
    // ignorar errores de cuota o modo privado
  }
  return until;
}

export function markInteractionSplashShown({
  cooldownDays = DONATION_INTERACTION_COOLDOWN_DAYS,
  now = Date.now(),
  storage = getDonationStorage(),
} = {}) {
  return setInteractionCooldownDays(cooldownDays, now, storage);
}

export function markDonationCtaClicked({
  cooldownDays = DONATION_DONATED_COOLDOWN_DAYS,
  now = Date.now(),
  storage = getDonationStorage(),
} = {}) {
  return setInteractionCooldownDays(cooldownDays, now, storage);
}
