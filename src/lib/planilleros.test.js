import { describe, expect, it } from "vitest";
import {
  MAX_PLANILLEROS,
  esNombrePlanilleroValido,
  formatPlanilleros,
  parsePlanilleros,
} from "./planilleros";

describe("planilleros", () => {
  it("valida nombre y apellido con al menos dos palabras", () => {
    expect(esNombrePlanilleroValido("Juan")).toBe(false);
    expect(esNombrePlanilleroValido("  Juan   Pérez  ")).toBe(true);
  });

  it("parsea y formatea hasta 3 planilleros por partido", () => {
    expect(MAX_PLANILLEROS).toBe(3);
    expect(parsePlanilleros("Juan Pérez · María Gómez · Lucas Díaz · Extra")).toEqual([
      "Juan Pérez",
      "María Gómez",
      "Lucas Díaz",
    ]);
    expect(formatPlanilleros(["  Juan  Pérez ", "María Gómez"])).toBe("Juan Pérez · María Gómez");
    expect(parsePlanilleros("")).toEqual([]);
  });
});
