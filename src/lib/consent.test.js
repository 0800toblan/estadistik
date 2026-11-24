import { describe, expect, it } from "vitest";
import {
  PRIVACY_STORAGE_KEY,
  clearPrivacyConsent,
  hasAcceptedPrivacy,
  readPrivacyConsent,
  savePrivacyConsent,
} from "./consent";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}

describe("consentimiento del aviso de privacidad", () => {
  it("no hay aceptación cuando el almacenamiento está vacío", () => {
    const storage = memoryStorage();
    expect(readPrivacyConsent(storage)).toBeNull();
    expect(hasAcceptedPrivacy(1, storage)).toBe(false);
  });

  it("guarda y lee la versión con la fecha de aceptación", () => {
    const storage = memoryStorage();
    const now = new Date("2026-11-24T12:00:00.000Z");
    const saved = savePrivacyConsent(3, now, storage);

    expect(saved).toEqual({ version: 3, acceptedAt: "2026-11-24T12:00:00.000Z" });
    expect(readPrivacyConsent(storage)).toEqual(saved);
    expect(hasAcceptedPrivacy(3, storage)).toBe(true);
  });

  it("vuelve a pedir la aceptación cuando cambia la versión del aviso", () => {
    const storage = memoryStorage();
    savePrivacyConsent(1, new Date("2026-01-01T00:00:00.000Z"), storage);

    expect(hasAcceptedPrivacy(2, storage)).toBe(false);
    expect(hasAcceptedPrivacy(1, storage)).toBe(true);
  });

  it("ignora datos corruptos o incompletos", () => {
    const corrupto = memoryStorage({ [PRIVACY_STORAGE_KEY]: "{no es json" });
    const incompleto = memoryStorage({ [PRIVACY_STORAGE_KEY]: '{"version":1}' });
    const versionTexto = memoryStorage({
      [PRIVACY_STORAGE_KEY]: '{"version":"1","acceptedAt":"2026-11-24"}',
    });

    expect(readPrivacyConsent(corrupto)).toBeNull();
    expect(readPrivacyConsent(incompleto)).toBeNull();
    expect(readPrivacyConsent(versionTexto)).toBeNull();
  });

  it("no rompe si el navegador bloquea la escritura", () => {
    const bloqueado = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };

    expect(() => savePrivacyConsent(1, new Date(), bloqueado)).not.toThrow();
    expect(() => clearPrivacyConsent(bloqueado)).not.toThrow();
  });

  it("permite borrar la aceptación guardada", () => {
    const storage = memoryStorage();
    savePrivacyConsent(1, new Date(), storage);
    clearPrivacyConsent(storage);

    expect(readPrivacyConsent(storage)).toBeNull();
    expect(hasAcceptedPrivacy(1, storage)).toBe(false);
  });
});
