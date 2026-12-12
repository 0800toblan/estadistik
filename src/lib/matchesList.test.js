import { describe, expect, it } from "vitest";
import { ordenarYAgruparPartidos } from "./matchesList";

describe("ordenarYAgruparPartidos", () => {
  const baseMatches = [
    { id: "m1", fecha: "2026-03-01", hora: "18:00", estado: "finalizado" },
    { id: "m2", fecha: "2026-03-08", hora: "18:00", estado: "finalizado" },
    { id: "m3", fecha: "2026-03-15", hora: "19:00", estado: "pendiente" },
    { id: "m4", fecha: "2026-03-22", hora: "17:00", estado: "pendiente" },
    { id: "m5", fecha: "2026-03-15", hora: "17:30", estado: "en_curso" },
  ];

  it("muestra la próxima fecha primero y manda los finalizados debajo", () => {
    const res = ordenarYAgruparPartidos(baseMatches, {
      filter: "todos",
      todayIso: "2026-03-15",
    });

    expect(res.gruposActivos.map(([f]) => f)).toEqual(["2026-03-15", "2026-03-22"]);
    // Dentro de la fecha actual, el partido en_curso aparece primero
    expect(res.gruposActivos[0][1].map((m) => m.id)).toEqual(["m5", "m3"]);
    // Los finalizados van debajo ordenados por fecha
    expect(res.gruposFinalizados.map(([f]) => f)).toEqual(["2026-03-08", "2026-03-01"]);
  });

  it("respeta el filtro seleccionado", () => {
    const res = ordenarYAgruparPartidos(baseMatches, {
      filter: "finalizado",
      todayIso: "2026-03-15",
    });
    expect(res.gruposActivos).toEqual([]);
    expect(res.gruposFinalizados).toHaveLength(2);
  });
});
