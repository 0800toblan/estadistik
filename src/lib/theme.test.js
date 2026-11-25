import { describe, expect, it } from "vitest";
import {
  DARK_THEME,
  LIGHT_THEME,
  THEME_STORAGE_KEY,
  readSavedTheme,
  resolveTheme,
  saveTheme,
} from "./theme";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}

describe("preferencia de tema", () => {
  it("sigue al sistema cuando no hay preferencia guardada", () => {
    expect(resolveTheme(memoryStorage(), { matches: false })).toBe(DARK_THEME);
    expect(resolveTheme(memoryStorage(), { matches: true })).toBe(LIGHT_THEME);
    expect(resolveTheme(memoryStorage(), null)).toBe(DARK_THEME);
  });

  it("la elección guardada gana sobre la preferencia del sistema", () => {
    const storage = memoryStorage({ [THEME_STORAGE_KEY]: LIGHT_THEME });
    expect(readSavedTheme(storage)).toBe(LIGHT_THEME);
    expect(resolveTheme(storage, { matches: false })).toBe(LIGHT_THEME);
  });

  it("ignora valores corruptos", () => {
    const storage = memoryStorage({ [THEME_STORAGE_KEY]: "sepia" });
    expect(readSavedTheme(storage)).toBeNull();
    expect(resolveTheme(storage, { matches: true })).toBe(LIGHT_THEME);
  });

  it("guarda y normaliza el tema elegido", () => {
    const storage = memoryStorage();
    expect(saveTheme(LIGHT_THEME, storage)).toBe(LIGHT_THEME);
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe(LIGHT_THEME);
    expect(saveTheme("otro", storage)).toBe(DARK_THEME);
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe(DARK_THEME);
  });

  it("no rompe si el navegador bloquea el almacenamiento", () => {
    const bloqueado = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(readSavedTheme(bloqueado)).toBeNull();
    expect(() => saveTheme(LIGHT_THEME, bloqueado)).not.toThrow();
  });
});
