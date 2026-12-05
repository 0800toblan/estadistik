import { describe, expect, it } from "vitest";
import { eventoStat } from "./eventos";

describe("eventoStat", () => {
  it("describe un alta con su etiqueta", () => {
    expect(eventoStat("puntos", 1)).toEqual({
      tipo: "PUNTOS",
      texto: "GOL convertido",
    });
  });

  it("describe una corrección como anulación", () => {
    expect(eventoStat("puntos", -1)).toEqual({
      tipo: "PUNTOS_ANULADO",
      texto: "GOL convertido — anulación",
    });
    expect(eventoStat("amarillas", -1)).toEqual({
      tipo: "AMARILLAS_ANULADO",
      texto: "Tarjeta AMARILLA — anulación",
    });
  });

  it("usa el nombre del campo si no hay etiqueta", () => {
    expect(eventoStat("nuevo", 1).texto).toBe("nuevo");
  });
});
