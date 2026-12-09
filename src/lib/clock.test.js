import { describe, expect, it } from "vitest";
import {
  estadoPeriodo,
  minutoDe,
  minutosUsados,
  periodoCorto,
  periodoLabel,
  puedePedirMinuto,
  juegoReanudadoParaMinuto,
  segundosDeEvento,
  segundosDelPeriodo,
} from "./clock";

describe("periodoLabel / periodoCorto", () => {
  it("distingue primer y segundo tiempo", () => {
    expect(periodoLabel(1)).toBe("1er tiempo");
    expect(periodoLabel(2)).toBe("2do tiempo");
    expect(periodoCorto(1)).toBe("1T");
    expect(periodoCorto(2)).toBe("2T");
  });
});

describe("estadoPeriodo", () => {
  it("usa el estado explícito del tiempo", () => {
    expect(estadoPeriodo({ estado: "en_curso", periodo_estado: "finalizado" })).toBe("finalizado");
  });

  it("infiere el estado en partidos viejos sin periodo_estado", () => {
    expect(estadoPeriodo({ estado: "pendiente" })).toBe("pendiente");
    expect(estadoPeriodo({ estado: "en_curso" })).toBe("en_curso");
    expect(estadoPeriodo({ estado: "finalizado" })).toBe("finalizado");
  });
});

describe("segundosDelPeriodo", () => {
  it("resta la base del tiempo actual", () => {
    expect(segundosDelPeriodo({ periodo_base_segundos: 1500 }, 1512)).toBe(12);
  });

  it("no muestra negativos", () => {
    expect(segundosDelPeriodo({ periodo_base_segundos: 1500 }, 1200)).toBe(0);
    expect(segundosDelPeriodo(null, 30)).toBe(30);
  });
});

describe("segundosDeEvento", () => {
  it("prefiere el segundo dentro del periodo", () => {
    expect(segundosDeEvento({ segundo_neto: 1900, periodo: 2, segundo_periodo: 400 })).toBe(400);
  });

  it("calcula desde el acumulado en eventos viejos", () => {
    expect(segundosDeEvento({ segundo_neto: 90, periodo: 1 })).toBe(90);
    expect(segundosDeEvento({ segundo_neto: 1590, periodo: 2 })).toBe(90);
  });
});

describe("minutoDe", () => {
  it("muestra el minuto de planilla", () => {
    expect(minutoDe(0)).toBe("1'");
    expect(minutoDe(1)).toBe("1'");
    expect(minutoDe(59)).toBe("1'");
    expect(minutoDe(60)).toBe("2'");
    expect(minutoDe(61)).toBe("2'");
    expect(minutoDe(1499)).toBe("25'");
    expect(minutoDe(1500)).toBe("25'");
  });
});

describe("minutosUsados / puedePedirMinuto", () => {
  const eventos = [
    { tipo: "MINUTO", equipo_id: "a", periodo: 1 },
    { tipo: "MINUTO", equipo_id: "a", periodo: 1 },
    { tipo: "MINUTO", equipo_id: "a", periodo: 2 },
    { tipo: "MINUTO", equipo_id: "b", periodo: 1 },
    { tipo: "GOL", equipo_id: "a", periodo: 1 },
  ];

  it("cuenta solo los minutos del equipo y tiempo pedidos", () => {
    expect(minutosUsados(eventos, "a", 1)).toBe(2);
    expect(minutosUsados(eventos, "a", 2)).toBe(1);
    expect(minutosUsados(eventos, "b", 1)).toBe(1);
    expect(minutosUsados(eventos, "b", 2)).toBe(0);
  });

  it("habilita hasta dos minutos por equipo y tiempo", () => {
    expect(puedePedirMinuto(eventos, "a", 1)).toBe(false);
    expect(puedePedirMinuto(eventos, "a", 2)).toBe(true);
    expect(puedePedirMinuto(eventos, "b", 1)).toBe(true);
  });

  it("tolera listas vacías", () => {
    expect(minutosUsados(null, "a", 1)).toBe(0);
    expect(puedePedirMinuto(undefined, "a", 1)).toBe(true);
  });
});

describe("juegoReanudadoParaMinuto", () => {
  it("impide pedir otro minuto si hay uno activo o el reloj no avanzó", () => {
    const evs = [{ tipo: "MINUTO", periodo: 1, segundo_periodo: 120 }];
    expect(juegoReanudadoParaMinuto(evs, 1, 120, true)).toBe(false);
    expect(juegoReanudadoParaMinuto(evs, 1, 120, false)).toBe(false);
    expect(juegoReanudadoParaMinuto(evs, 1, 121, false)).toBe(true);
    expect(juegoReanudadoParaMinuto([], 1, 0, false)).toBe(true);
  });
});
