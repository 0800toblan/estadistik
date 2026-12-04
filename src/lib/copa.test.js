import { describe, expect, it } from "vitest";
import { crucesDeCuartos, etapasDeCuartos, partidosDeCuartos, RONDA_CUARTOS } from "./copa";

const slot = (id, rank) => ({ team: { id, nombre: id.toUpperCase() }, rank, status: "FINALIZADO" });

describe("crucesDeCuartos", () => {
  it("arma 3.° vs 6.° y 4.° vs 5.° con la ronda de cuartos", () => {
    const cruces = crucesDeCuartos({
      3: slot("c", 3),
      4: slot("d", 4),
      5: slot("e", 5),
      6: slot("f", 6),
    });

    expect(cruces).toEqual([
      { etapa: "CF1", ronda: RONDA_CUARTOS, equipo_a_id: "c", equipo_b_id: "f" },
      { etapa: "CF2", ronda: RONDA_CUARTOS, equipo_a_id: "d", equipo_b_id: "e" },
    ]);
  });

  it("solo arma el cruce cuyos dos equipos están definidos", () => {
    const cruces = crucesDeCuartos({
      3: slot("c", 3),
      6: slot("f", 6),
      4: slot("d", 4),
    });

    expect(cruces.map((c) => c.etapa)).toEqual(["CF1"]);
  });

  it("ignora puestos sin equipo", () => {
    const cruces = crucesDeCuartos({
      3: slot("c", 3),
      6: slot("f", 6),
      4: null,
      5: undefined,
    });

    expect(cruces).toEqual([
      { etapa: "CF1", ronda: RONDA_CUARTOS, equipo_a_id: "c", equipo_b_id: "f" },
    ]);
  });

  it("no arma nada sin puestos", () => {
    expect(crucesDeCuartos({})).toEqual([]);
    expect(crucesDeCuartos()).toEqual([]);
  });
});

describe("etapasDeCuartos", () => {
  const partidos = [
    { id: "1", liga_id: "L1", fase: "copa", etapa: "CF1" },
    { id: "2", liga_id: "L1", fase: "copa", etapa: "SF1" },
    { id: "3", liga_id: "L2", fase: "copa", etapa: "CF2" },
    { id: "4", liga_id: "L1", fase: "liga", etapa: null },
  ];

  it("devuelve las etapas de cuartos cargadas de la liga", () => {
    expect([...etapasDeCuartos(partidos, "L1")]).toEqual(["CF1"]);
  });

  it("sin liga mira todas y sin partidos devuelve vacío", () => {
    expect([...etapasDeCuartos(partidos)]).toEqual(["CF1", "CF2"]);
    expect([...etapasDeCuartos()]).toEqual([]);
  });
});

describe("partidosDeCuartos", () => {
  const slots = {
    3: slot("c", 3),
    4: slot("d", 4),
    5: slot("e", 5),
    6: slot("f", 6),
  };

  it("arma los partidos de copa con ronda 11 y en pendiente", () => {
    let n = 0;
    const partidos = partidosDeCuartos({
      lockedSlots: slots,
      ligaId: "L1",
      fecha: "2027-04-10",
      idDe: () => `m${++n}`,
    });

    expect(partidos).toHaveLength(2);
    expect(partidos[0]).toMatchObject({
      id: "m1",
      liga_id: "L1",
      equipo_a_id: "c",
      equipo_b_id: "f",
      fecha: "2027-04-10",
      ronda: 11,
      fase: "copa",
      etapa: "CF1",
      estado: "pendiente",
      periodo: 1,
      resultado_equipo_a: 0,
      resultado_equipo_b: 0,
    });
    expect(partidos[1]).toMatchObject({ etapa: "CF2", equipo_a_id: "d", equipo_b_id: "e" });
  });

  it("no repite los cruces que ya están en la planilla", () => {
    const partidos = partidosDeCuartos({
      lockedSlots: slots,
      ligaId: "L1",
      fecha: "2027-04-10",
      existentes: [{ liga_id: "L1", etapa: "CF1" }],
      idDe: () => "m1",
    });

    expect(partidos.map((p) => p.etapa)).toEqual(["CF2"]);
  });

  it("no crea nada si ya están los dos cruces", () => {
    const partidos = partidosDeCuartos({
      lockedSlots: slots,
      ligaId: "L1",
      fecha: "2027-04-10",
      existentes: [
        { liga_id: "L1", etapa: "CF1" },
        { liga_id: "L1", etapa: "CF2" },
      ],
      idDe: () => "m1",
    });

    expect(partidos).toEqual([]);
  });
});
