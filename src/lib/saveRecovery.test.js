import { describe, expect, it } from "vitest";
import { resumenCambios } from "./saveRecovery";

const base = () => ({
  leagues: [{ id: "l1", nombre: "Liga" }],
  teams: [
    { id: "t1", liga_id: "l1", nombre: "Fosforitos" },
    { id: "t2", liga_id: "l1", nombre: "Falcons" },
  ],
  players: [],
  matches: [{ id: "m1", estado: "pendiente" }],
  stats: [],
});

describe("resumenCambios", () => {
  it("cuenta altas, ediciones y bajas por tabla", () => {
    const antes = base();
    const despues = {
      ...antes,
      teams: [
        { id: "t1", liga_id: "l1", nombre: "Fosforitos FC" },
        { id: "t3", liga_id: "l1", nombre: "CEF 102" },
      ],
      matches: [{ id: "m1", estado: "finalizado" }],
      stats: [{ id: "s1", partido_id: "m1", jugador_id: "j1", puntos: 3 }],
    };

    expect(resumenCambios(antes, despues)).toBe("3 equipos, 1 partido, 1 estadística");
  });

  it("usa singular y plural según la cantidad", () => {
    const antes = base();
    const despues = {
      ...antes,
      matches: [
        { id: "m1", estado: "finalizado" },
        { id: "m2", estado: "pendiente" },
      ],
    };

    expect(resumenCambios(antes, despues)).toBe("2 partidos");
    expect(resumenCambios(antes, { ...antes, matches: [{ id: "m1", estado: "finalizado" }] })).toBe(
      "1 partido",
    );
  });

  it("no cuenta filas iguales aunque cambie el orden de las claves", () => {
    const antes = base();
    const despues = {
      ...antes,
      teams: [{ nombre: "Fosforitos", id: "t1", liga_id: "l1" }, antes.teams[1]],
    };

    expect(resumenCambios(antes, despues)).toBe("");
  });

  it("devuelve vacío sin cambios o sin datos", () => {
    expect(resumenCambios(base(), base())).toBe("");
    expect(resumenCambios(null, base())).toBe("1 liga, 2 equipos, 1 partido");
    expect(resumenCambios()).toBe("");
  });
});
