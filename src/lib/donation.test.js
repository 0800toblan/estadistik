import { describe, expect, it } from "vitest";
import {
  DONATION_COPY,
  DONATION_SNOOZE_KEY,
  DONATION_URL,
  canShowDonationSplash,
  clearDonationSnooze,
  getDonationCopy,
  snoozeDonationSplash,
} from "./donation";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe("donation helpers", () => {
  it("expone la URL oficial de Monedita", () => {
    expect(DONATION_URL).toBe("https://monedita.ar/estadistik");
  });

  it("devuelve textos específicos para flyer, stats, planilla y fallback general", () => {
    expect(getDonationCopy("flyer")).toEqual(DONATION_COPY.flyer);
    expect(getDonationCopy("stats")).toEqual(DONATION_COPY.stats);
    expect(getDonationCopy("planilla")).toEqual(DONATION_COPY.planilla);
    expect(getDonationCopy("otro")).toEqual(DONATION_COPY.general);
    expect(getDonationCopy(undefined)).toEqual(DONATION_COPY.general);
  });

  it("permite mostrar el splash si no hay snooze o si storage es null", () => {
    expect(canShowDonationSplash(1000, createMemoryStorage())).toBe(true);
    expect(canShowDonationSplash(1000, null)).toBe(true);
  });

  it("respeta un snooze activo y habilita cuando vence", () => {
    const storage = createMemoryStorage();
    const now = 1_700_000_000_000;
    const until = snoozeDonationSplash(24, now, storage);

    expect(until).toBe(now + 24 * 3600 * 1000);
    expect(canShowDonationSplash(now + 1000, storage)).toBe(false);
    expect(canShowDonationSplash(until - 1, storage)).toBe(false);
    expect(canShowDonationSplash(until, storage)).toBe(true);
    expect(canShowDonationSplash(until + 1, storage)).toBe(true);
  });

  it("ignora valores corruptos en localStorage", () => {
    const storage = createMemoryStorage({ [DONATION_SNOOZE_KEY]: "no-es-numero" });
    expect(canShowDonationSplash(1000, storage)).toBe(true);
  });

  it("limpia el snooze correctamente", () => {
    const storage = createMemoryStorage();
    snoozeDonationSplash(24, 1000, storage);
    expect(canShowDonationSplash(2000, storage)).toBe(false);
    clearDonationSnooze(storage);
    expect(canShowDonationSplash(2000, storage)).toBe(true);
  });
});
