import { describe, expect, it } from "vitest";
import { isAdminRole } from "./constants";

describe("isAdminRole", () => {
  it("reconoce únicamente el rol admin sin importar mayúsculas ni espacios", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("  ADMIN ")).toBe(true);
  });

  it("rechaza otros roles o valores vacíos", () => {
    expect(isAdminRole("organizador")).toBe(false);
    expect(isAdminRole("planillero")).toBe(false);
    expect(isAdminRole("superadmin")).toBe(false);
    expect(isAdminRole("")).toBe(false);
    expect(isAdminRole(null)).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
  });
});
