// Persistencia local de la aceptación del aviso de privacidad.
// No usa Supabase: el público puede leer sin cuenta y la preferencia es del navegador.

export const PRIVACY_STORAGE_KEY = "estadistik.privacy.consent";

export function getPrivacyStorage() {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    // Algunos navegadores bloquean localStorage (modo privado, políticas del sitio).
    return null;
  }
}

export function readPrivacyConsent(storage = getPrivacyStorage()) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PRIVACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.version !== "number" ||
      typeof parsed.acceptedAt !== "string"
    ) {
      return null;
    }
    return { version: parsed.version, acceptedAt: parsed.acceptedAt };
  } catch {
    return null;
  }
}

export function hasAcceptedPrivacy(version, storage = getPrivacyStorage()) {
  const consent = readPrivacyConsent(storage);
  return Boolean(consent && consent.version === version);
}

export function savePrivacyConsent(version, now = new Date(), storage = getPrivacyStorage()) {
  const consent = { version, acceptedAt: now.toISOString() };
  if (storage) {
    try {
      storage.setItem(PRIVACY_STORAGE_KEY, JSON.stringify(consent));
    } catch {
      // Sin espacio o sin permiso: la aceptación vale para esta sesión y se vuelve a pedir luego.
    }
  }
  return consent;
}

export function clearPrivacyConsent(storage = getPrivacyStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(PRIVACY_STORAGE_KEY);
  } catch {
    // Nada que limpiar si el navegador no permite escribir.
  }
}
