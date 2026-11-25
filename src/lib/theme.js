// Preferencia de tema claro/oscuro. Si no hay elección guardada se sigue al sistema.

export const THEME_STORAGE_KEY = "estadistik.theme";
export const DARK_THEME = "dark";
export const LIGHT_THEME = "light";

export function getThemeStorage() {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    // localStorage puede estar bloqueado (modo privado, políticas del sitio).
    return null;
  }
}

export function getMediaQuery() {
  try {
    if (typeof window === "undefined" || !window.matchMedia) return null;
    return window.matchMedia("(prefers-color-scheme: light)");
  } catch {
    return null;
  }
}

export function readSavedTheme(storage = getThemeStorage()) {
  if (!storage) return null;
  try {
    const value = storage.getItem(THEME_STORAGE_KEY);
    return value === LIGHT_THEME || value === DARK_THEME ? value : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme, storage = getThemeStorage()) {
  const value = theme === LIGHT_THEME ? LIGHT_THEME : DARK_THEME;
  if (storage) {
    try {
      storage.setItem(THEME_STORAGE_KEY, value);
    } catch {
      // Sin permiso: el cambio vale para esta sesión.
    }
  }
  return value;
}

export function resolveTheme(storage = getThemeStorage(), media = getMediaQuery()) {
  return readSavedTheme(storage) ?? (media?.matches ? LIGHT_THEME : DARK_THEME);
}
