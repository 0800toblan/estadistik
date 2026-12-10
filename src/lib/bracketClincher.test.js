import { describe, expect, it } from "vitest";
import { computeLockedBracket } from "./bracketClincher";

const teams = [
  { id: 1, nombre: "A" },
  { id: 2, nombre: "B" },
  { id: 3, nombre: "C" },
];

const scorer = (res) => (matchId, teamId) => res[matchId]?.[teamId] ?? 0;
const fin = (id, a, b) => ({ id, equipo_a_id: a, equipo_b_id: b, estado: "finalizado" });

describe("computeLockedBracket", () => {
  it("calcula la cantidad de partidos de ida y vuelta", () => {
    const r = computeLockedBracket(teams, [], scorer({}));
    // 3 equipos, ida y vuelta: 6 partidos, 4 por equipo.
    expect(r.totalRegularMatches).toBe(6);
    expect(r.finishedCount).toBe(0);
    expect(r.allRegularFinished).toBe(false);
    expect(Object.values(r.lockedSlots).every((s) => s === null)).toBe(true);
    expect(r.top2ClinchedIds.size).toBe(0);
  });

  it("con la fase regular terminada fija todas las posiciones", () => {
    // A gana todo, B le gana a C dos veces.
    const matches = [
      fin(1, 1, 2),
      fin(2, 2, 1),
      fin(3, 1, 3),
      fin(4, 3, 1),
      fin(5, 2, 3),
      fin(6, 3, 2),
    ];
    const res = {
      1: { 1: 5, 2: 1 },
      2: { 2: 1, 1: 5 },
      3: { 1: 5, 3: 1 },
      4: { 3: 1, 1: 5 },
      5: { 2: 3, 3: 1 },
      6: { 3: 1, 2: 3 },
    };
    const r = computeLockedBracket(teams, matches, scorer(res));

    expect(r.allRegularFinished).toBe(true);
    expect(r.standings.map((s) => s.team.id)).toEqual([1, 2, 3]);
    expect(r.lockedSlots[1]).toMatchObject({ rank: 1, status: "FINALIZADO", pts: 12 });
    expect(r.lockedSlots[3].team.id).toBe(3);
    expect([...r.top2ClinchedIds].sort()).toEqual([1, 2]);
  });

  it("asegura el primer puesto antes de terminar si nadie puede alcanzarlo", () => {
    // A gana sus 4 partidos; B y C solo empataron entre sí una vez.
    const matches = [fin(1, 1, 2), fin(2, 2, 1), fin(3, 1, 3), fin(4, 3, 1), fin(5, 2, 3)];
    const res = {
      1: { 1: 5, 2: 1 },
      2: { 2: 1, 1: 5 },
      3: { 1: 5, 3: 1 },
      4: { 3: 1, 1: 5 },
      5: { 2: 2, 3: 2 },
    };
    const r = computeLockedBracket(teams, matches, scorer(res));

    expect(r.allRegularFinished).toBe(false);
    expect(r.lockedSlots[1]).toMatchObject({ status: "ASEGURADO", pts: 12 });
    expect(r.top2ClinchedIds.has(1)).toBe(true);
    // B y C todavía pueden cambiar de lugar en el último partido.
    expect(r.lockedSlots[2]).toBeNull();
    expect(r.lockedSlots[3]).toBeNull();
  });

  it("usa la cantidad real de partidos programados en formato solo ida", () => {
    const matches = [fin(1, 1, 2), fin(2, 1, 3), fin(3, 2, 3)];
    const res = {
      1: { 1: 4, 2: 1 },
      2: { 1: 5, 3: 2 },
      3: { 2: 3, 3: 1 },
    };
    const r = computeLockedBracket(teams, matches, scorer(res));

    expect(r.totalRegularMatches).toBe(3);
    expect(r.allRegularFinished).toBe(true);
    expect(r.lockedSlots[1]).toMatchObject({ rank: 1, status: "FINALIZADO", pts: 6 });
    expect(r.lockedSlots[2]).toMatchObject({ rank: 2, status: "FINALIZADO", pts: 3 });
    expect(r.lockedSlots[3]).toMatchObject({ rank: 3, status: "FINALIZADO", pts: 0 });
  });
});
