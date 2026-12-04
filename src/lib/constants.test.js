import { describe, expect, it } from "vitest";
import { isSuperAdmin } from "./constants";

describe("isSuperAdmin", () => {
  it("reconoce solo el email fijo, sin importar mayúsculas ni espacios", () => {
    expect(isSuperAdmin("toblanqui@outlook.com")).toBe(true);
    expect(isSuperAdmin("  TOBLANQUI@OUTLOOK.COM ")).toBe(true);
  });

  it("no reconoce otros emails ni valores vacíos", () => {
    expect(isSuperAdmin("otro@outlook.com")).toBe(false);
    expect(isSuperAdmin("toblanqui@outlook.com.evil.com")).toBe(false);
    expect(isSuperAdmin("")).toBe(false);
    expect(isSuperAdmin(null)).toBe(false);
    expect(isSuperAdmin(undefined)).toBe(false);
  });
});
