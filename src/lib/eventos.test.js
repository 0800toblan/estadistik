import { describe, expect, it } from "vitest";
import { agruparAsistenciasConGoles, eventoStat } from "./eventos";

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

describe("agruparAsistenciasConGoles", () => {
  it("adjunta la asistencia debajo del gol correspondiente y quita la fila suelta", () => {
    const eventos = [
      {
        id: "e2",
        tipo: "ASISTENCIAS",
        equipo_id: "eqA",
        periodo: 1,
        segundo_neto: 122,
        detalle: "#7 Gómez — Asistencia",
      },
      {
        id: "e1",
        tipo: "PUNTOS",
        equipo_id: "eqA",
        periodo: 1,
        segundo_neto: 120,
        detalle: "#10 Pérez — GOL convertido",
      },
    ];
    const res = agruparAsistenciasConGoles(eventos);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe("e1");
    expect(res[0].asistenciaDetalle).toBe("#7 Gómez — Asistencia");
  });

  it("no agrupa si es de otro equipo o está fuera de la ventana de 30s", () => {
    const eventos = [
      {
        id: "e2",
        tipo: "ASISTENCIAS",
        equipo_id: "eqB",
        periodo: 1,
        segundo_neto: 122,
        detalle: "#4 Ruiz — Asistencia",
      },
      {
        id: "e1",
        tipo: "PUNTOS",
        equipo_id: "eqA",
        periodo: 1,
        segundo_neto: 120,
        detalle: "#10 Pérez — GOL convertido",
      },
    ];
    const res = agruparAsistenciasConGoles(eventos);
    expect(res).toHaveLength(2);
    expect(res[1].asistenciaDetalle).toBeUndefined();
  });
});
