import { describe, expect, it } from "vitest";
import { MIN_PASSWORD_LENGTH, isValidEmail, normalizeEmail, passwordError } from "./userRules";

describe("normalizeEmail", () => {
  it("recorta espacios y pasa a minúsculas", () => {
    expect(normalizeEmail("  Organizador@Club.COM ")).toBe("organizador@club.com");
  });

  it("tolera null y undefined", () => {
    expect(normalizeEmail(null)).toBe("");
    expect(normalizeEmail(undefined)).toBe("");
  });
});

describe("isValidEmail", () => {
  it("acepta emails con usuario, arroba y dominio", () => {
    expect(isValidEmail("organizador@club.com")).toBe(true);
    expect(isValidEmail("  ORGANIZADOR@CLUB.COM ")).toBe(true);
  });

  it("rechaza valores incompletos o con espacios", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("organizador")).toBe(false);
    expect(isValidEmail("organizador@")).toBe(false);
    expect(isValidEmail("organizador@club")).toBe(false);
    expect(isValidEmail("organizador @club.com")).toBe(false);
  });
});

describe("passwordError", () => {
  it("exige el mínimo de caracteres", () => {
    expect(MIN_PASSWORD_LENGTH).toBe(12);
    expect(passwordError("Korf-123456")).toMatch(/al menos 12/);
  });

  it("exige letras y números", () => {
    expect(passwordError("sololetraslargas")).toBe("La contraseña debe combinar letras y números.");
    expect(passwordError("123456789012")).toBe("La contraseña debe combinar letras y números.");
  });

  it("acepta una clave que cumple todo", () => {
    expect(passwordError("Korf-2026-Liga")).toBe("");
  });
});
