import { describe, expect, it } from "vitest";
import { etiquetaFechaRelativa, ordenarYAgruparPartidos } from "./matchesList";

describe("ordenarYAgruparPartidos", () => {
  const baseMatches = [
    {
      id: "m1",
      fecha: "2026-03-01",
      hora: "18:00",
      estado: "finalizado",
      equipo_a_id: "t1",
      equipo_b_id: "t2",
    },
    {
      id: "m2",
      fecha: "2026-03-08",
      hora: "18:00",
      estado: "finalizado",
      equipo_a_id: "t3",
      equipo_b_id: "t4",
    },
    {
      id: "m3",
      fecha: "2026-03-15",
      hora: "19:00",
      estado: "pendiente",
      equipo_a_id: "t1",
      equipo_b_id: "t3",
    },
    {
      id: "m4",
      fecha: "2026-03-22",
      hora: "17:00",
      estado: "pendiente",
      equipo_a_id: "t2",
      equipo_b_id: "t4",
    },
    {
      id: "m5",
      fecha: "2026-03-15",
      hora: "17:30",
      estado: "en_curso",
      equipo_a_id: "t2",
      equipo_b_id: "t3",
    },
  ];

  it("muestra la próxima fecha primero y manda los finalizados debajo", () => {
    const res = ordenarYAgruparPartidos(baseMatches, {
      filter: "todos",
      todayIso: "2026-03-15",
    });

    expect(res.gruposActivos.map(([f]) => f)).toEqual(["2026-03-15", "2026-03-22"]);
    expect(res.gruposActivos[0][1].map((m) => m.id)).toEqual(["m5", "m3"]);
    expect(res.gruposFinalizados.map(([f]) => f)).toEqual(["2026-03-08", "2026-03-01"]);
    expect(res.counts).toEqual({
      todos: 5,
      en_curso: 1,
      en_revision: 0,
      pendiente: 2,
      finalizado: 2,
    });
  });

  it("filtra por estado y por equipo manteniendo contadores del equipo", () => {
    const res = ordenarYAgruparPartidos(baseMatches, {
      filter: "pendiente",
      teamId: "t1",
      todayIso: "2026-03-15",
    });
    expect(res.counts).toEqual({
      todos: 2,
      en_curso: 0,
      en_revision: 0,
      pendiente: 1,
      finalizado: 1,
    });
    expect(res.gruposActivos.flatMap(([, list]) => list).map((m) => m.id)).toEqual(["m3"]);
    expect(res.gruposFinalizados).toEqual([]);
  });

  it("calcula etiquetas relativas HOY y MAÑANA", () => {
    expect(etiquetaFechaRelativa("2026-03-15", "2026-03-15")).toBe("HOY");
    expect(etiquetaFechaRelativa("2026-03-16", "2026-03-15")).toBe("MAÑANA");
    expect(etiquetaFechaRelativa("2026-03-17", "2026-03-15")).toBeNull();
  });
});
