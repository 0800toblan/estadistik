import { describe, expect, it } from "vitest";
import {
  DONATION_COOLDOWN_KEY,
  DONATION_COPY,
  DONATION_DONATED_COOLDOWN_DAYS,
  DONATION_INTERACTIONS_KEY,
  DONATION_INTERACTION_COOLDOWN_DAYS,
  DONATION_INTERACTION_THRESHOLD,
  DONATION_SNOOZE_KEY,
  DONATION_URL,
  canShowDonationSplash,
  canShowInteractionDonationSplash,
  clearDonationSnooze,
  getDonationCopy,
  isSafeMomentToShowInteractionSplash,
  isViewEligibleForInteraction,
  markDonationCtaClicked,
  markInteractionSplashShown,
  readInteractionCount,
  recordDonationInteraction,
  resetInteractionCount,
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

  it("expone copy específico para interacciones", () => {
    expect(getDonationCopy("interactions")).toEqual(DONATION_COPY.interactions);
  });

  it("valida qué vistas son elegibles para contar interacciones", () => {
    expect(isViewEligibleForInteraction("home")).toBe(true);
    expect(isViewEligibleForInteraction("matches")).toBe(true);
    expect(isViewEligibleForInteraction("stats")).toBe(true);
    expect(isViewEligibleForInteraction("standings")).toBe(true);
    expect(isViewEligibleForInteraction("teams")).toBe(true);
    expect(isViewEligibleForInteraction("tournament")).toBe(true);
    expect(isViewEligibleForInteraction("leagues")).toBe(true);

    // En match cuenta solo lectura pública
    expect(isViewEligibleForInteraction("match", { canWriteAny: false })).toBe(true);
    expect(isViewEligibleForInteraction("match", { canWriteAny: true })).toBe(false);

    // Vistas de administración o flujo operativo excluidas
    expect(isViewEligibleForInteraction("flyers")).toBe(false);
    expect(isViewEligibleForInteraction("signatures")).toBe(false);
    expect(isViewEligibleForInteraction("new")).toBe(false);
    expect(isViewEligibleForInteraction("users")).toBe(false);

    // Contextos bloqueados
    expect(isViewEligibleForInteraction("home", { isQrSession: true })).toBe(false);
    expect(isViewEligibleForInteraction("home", { isTvMode: true })).toBe(false);
    expect(isViewEligibleForInteraction("home", { privacyGateOpen: true })).toBe(false);
  });

  it("solo permite mostrar el splash de interacciones en momentos seguros", () => {
    expect(isSafeMomentToShowInteractionSplash("home")).toBe(true);
    expect(isSafeMomentToShowInteractionSplash("stats")).toBe(true);
    expect(isSafeMomentToShowInteractionSplash("match")).toBe(false);
    expect(isSafeMomentToShowInteractionSplash("home", { isQrSession: true })).toBe(false);
    expect(isSafeMomentToShowInteractionSplash("home", { isTvMode: true })).toBe(false);
    expect(isSafeMomentToShowInteractionSplash("home", { privacyGateOpen: true })).toBe(false);
    expect(isSafeMomentToShowInteractionSplash("home", { privacyReviewOpen: true })).toBe(false);
    expect(isSafeMomentToShowInteractionSplash("home", { alreadyOpen: true })).toBe(false);
  });

  it("cuenta interacciones hasta llegar a 10 y devuelve reached=true", () => {
    const storage = createMemoryStorage();
    const now = 1_700_000_000_000;
    for (let i = 1; i < DONATION_INTERACTION_THRESHOLD; i++) {
      expect(recordDonationInteraction({ now, storage })).toEqual({ count: i, reached: false });
    }
    expect(recordDonationInteraction({ now, storage })).toEqual({
      count: DONATION_INTERACTION_THRESHOLD,
      reached: true,
    });
    expect(readInteractionCount(storage)).toBe(DONATION_INTERACTION_THRESHOLD);
  });

  it("no incrementa durante snooze de 24 h ni cooldown de 7 días y retoma al vencer", () => {
    const storage = createMemoryStorage();
    const now = 1_700_000_000_000;

    snoozeDonationSplash(24, now, storage);
    expect(recordDonationInteraction({ now: now + 1000, storage })).toEqual({
      count: 0,
      reached: false,
    });
    expect(readInteractionCount(storage)).toBe(0);

    clearDonationSnooze(storage);
    const cooldownUntil = markInteractionSplashShown({ now, storage });
    expect(cooldownUntil).toBe(now + DONATION_INTERACTION_COOLDOWN_DAYS * 24 * 3600 * 1000);
    expect(canShowInteractionDonationSplash(cooldownUntil - 1, storage)).toBe(false);
    expect(recordDonationInteraction({ now: cooldownUntil - 1, storage })).toEqual({
      count: 0,
      reached: false,
    });
    expect(canShowInteractionDonationSplash(cooldownUntil, storage)).toBe(true);
    expect(recordDonationInteraction({ now: cooldownUntil, storage })).toEqual({
      count: 1,
      reached: false,
    });
  });

  it("aplica cooldown largo de 30 días al hacer clic en apoyar sin bloquear descargas explícitas", () => {
    const storage = createMemoryStorage();
    const now = 1_700_000_000_000;
    recordDonationInteraction({ now, storage });
    const until = markDonationCtaClicked({ now, storage });

    expect(until).toBe(now + DONATION_DONATED_COOLDOWN_DAYS * 24 * 3600 * 1000);
    expect(readInteractionCount(storage)).toBe(0);
    expect(canShowInteractionDonationSplash(now + 1000, storage)).toBe(false);
    expect(canShowDonationSplash(now + 1000, storage)).toBe(true);
  });

  it("maneja valores corruptos o negativos en localStorage de interacciones y cooldown", () => {
    const storage = createMemoryStorage({
      [DONATION_INTERACTIONS_KEY]: "-5",
      [DONATION_COOLDOWN_KEY]: "basura",
    });
    expect(readInteractionCount(storage)).toBe(0);
    expect(canShowInteractionDonationSplash(1000, storage)).toBe(true);
    resetInteractionCount(storage);
    expect(readInteractionCount(storage)).toBe(0);
  });
});
