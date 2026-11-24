import { describe, expect, it } from "vitest";
import { computeStandings } from "./standings";

const teams = [
  { id: 1, nombre: "Escorpiones" },
  { id: 2, nombre: "Fosforitos" },
  { id: 3, nombre: "CEF 102" },
];

// Resultados como { [matchId]: { [teamId]: goles } }
const scorer = (res) => (matchId, teamId) => res[matchId]?.[teamId] ?? 0;

const partido = (id, a, b, estado = "finalizado") => ({
  id,
  equipo_a_id: a,
  equipo_b_id: b,
  estado,
});

describe("computeStandings", () => {
  it("arranca todos en cero, ordenados por nombre", () => {
    const rows = computeStandings(teams, [], scorer({}));
    expect(rows.map((r) => r.nombre)).toEqual(["CEF 102", "Escorpiones", "Fosforitos"]);
    expect(rows.every((r) => r.pj === 0 && r.pts === 0)).toBe(true);
  });

  it("da 3 puntos al ganador y 1 a cada uno en empate", () => {
    const matches = [partido(10, 1, 2), partido(11, 2, 3)];
    const res = { 10: { 1: 12, 2: 8 }, 11: { 2: 5, 3: 5 } };
    const rows = computeStandings(teams, matches, scorer(res));
    const porId = Object.fromEntries(rows.map((r) => [r.equipoId, r]));

    expect(porId[1]).toMatchObject({ pj: 1, pg: 1, pts: 3, gf: 12, gc: 8, dif: 4 });
    expect(porId[2]).toMatchObject({ pj: 2, pe: 1, pp: 1, pts: 1, gf: 13, gc: 17, dif: -4 });
    expect(porId[3]).toMatchObject({ pj: 1, pe: 1, pts: 1, dif: 0 });
  });

  it("ignora partidos no finalizados", () => {
    const matches = [partido(10, 1, 2, "en_curso"), partido(11, 1, 3, "pendiente")];
    const res = { 10: { 1: 3, 2: 0 } };
    const rows = computeStandings(teams, matches, scorer(res));
    expect(rows.every((r) => r.pj === 0)).toBe(true);
  });

  it("ignora partidos con equipos de otra liga", () => {
    const rows = computeStandings(teams, [partido(10, 1, 99)], scorer({ 10: { 1: 5 } }));
    expect(rows.find((r) => r.equipoId === 1).pj).toBe(0);
  });

  it("desempata por diferencia, luego goles a favor y luego nombre", () => {
    const cuatro = [...teams, { id: 4, nombre: "Uruguay Korf" }];
    const matches = [partido(1, 1, 4), partido(2, 2, 4), partido(3, 3, 4)];
    // 1, 2 y 3 le ganan a 4: igual puntaje.
    const res = {
      1: { 1: 10, 4: 5 }, // dif +5, gf 10
      2: { 2: 8, 4: 3 }, // dif +5, gf 8
      3: { 3: 7, 4: 0 }, // dif +7
    };
    const rows = computeStandings(cuatro, matches, scorer(res));
    expect(rows.map((r) => r.equipoId)).toEqual([3, 1, 2, 4]);
  });
});
