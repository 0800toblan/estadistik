import { describe, expect, it } from "vitest";
import { agruparJornadas, estadoJornada, resultadoPartido } from "./jornadas";

const partido = (id, ronda, fecha, hora, estado = "pendiente", extra = {}) => ({
  id,
  ronda,
  fecha,
  hora,
  estado,
  equipo_a_id: "a",
  equipo_b_id: "b",
  ...extra,
});

describe("agruparJornadas", () => {
  it("agrupa por ronda y ordena los partidos por fecha y hora", () => {
    const jornadas = agruparJornadas([
      partido("b", 2, "2026-12-06", "12:30"),
      partido("a", 2, "2026-12-06", "10:00"),
      partido("c", 1, "2026-11-22", "10:00"),
    ]);

    expect(jornadas.map((j) => j.numero)).toEqual([1, 2]);
    expect(jornadas[1].partidos.map((m) => m.id)).toEqual(["a", "b"]);
    expect(jornadas[1].fecha).toBe("2026-12-06");
  });

  it("deduce la jornada por fecha cuando falta ronda", () => {
    const jornadas = agruparJornadas([
      partido("c", null, "2026-11-22", "10:00"),
      partido("d", null, "2026-12-06", "10:00"),
      partido("a", 1, "2026-11-22", "10:00"),
    ]);

    expect(jornadas.map((j) => j.numero)).toEqual([1, 2]);
    expect(jornadas[0].partidos).toHaveLength(2);
    expect(jornadas[1].partidos.map((m) => m.id)).toEqual(["d"]);
  });

  it("devuelve una lista vacía sin partidos", () => {
    expect(agruparJornadas([])).toEqual([]);
    expect(agruparJornadas()).toEqual([]);
  });
});

describe("estadoJornada", () => {
  it("marca completa, en vivo, parcial y pendiente", () => {
    expect(estadoJornada([{ estado: "finalizado" }, { estado: "finalizado" }])).toBe("completa");
    expect(estadoJornada([{ estado: "finalizado" }, { estado: "en_curso" }])).toBe("en_vivo");
    expect(estadoJornada([{ estado: "finalizado" }, { estado: "pendiente" }])).toBe("parcial");
    expect(estadoJornada([{ estado: "pendiente" }])).toBe("pendiente");
    expect(estadoJornada([])).toBe("vacia");
  });
});

describe("resultadoPartido", () => {
  const getScore = (map) => (id, teamId) => map[id]?.[teamId] ?? 0;

  it("no muestra resultado en partidos sin jugar", () => {
    expect(resultadoPartido({ id: "p1", estado: "pendiente" }, getScore({}))).toEqual({
      jugado: false,
      golesA: 0,
      golesB: 0,
      empate: false,
      ganadorId: null,
    });
  });

  it("detecta empate solo cuando terminó", () => {
    const getEmpate = () => 8;
    const finalizado = resultadoPartido({ id: "x", estado: "finalizado" }, getEmpate);
    const enCurso = resultadoPartido({ id: "x", estado: "en_curso" }, getEmpate);

    expect(finalizado.empate).toBe(true);
    expect(finalizado.ganadorId).toBeNull();
    expect(enCurso.empate).toBe(false);
  });

  it("devuelve el ganador cuando hay diferencia", () => {
    const match = { id: "p1", estado: "finalizado", equipo_a_id: "a", equipo_b_id: "b" };
    const resultado = resultadoPartido(match, getScore({ p1: { a: 7, b: 9 } }));
    expect(resultado.ganadorId).toBe("b");
    expect(resultado.golesB).toBe(9);
  });
});
