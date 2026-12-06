import { afterEach, describe, expect, it, vi } from "vitest";
import {
  apellidoDe,
  calcularSegundosActuales,
  fechaISOLocal,
  fmtFecha,
  fmtRelojNeto,
  porApellido,
  porGenero,
  sumarDiasISO,
  sumarMinutosHora,
  verNombre,
} from "./formatters";

describe("apellidoDe", () => {
  it("toma la última palabra", () => {
    expect(apellidoDe("Ana María Gómez")).toBe("Gómez");
  });
  it("respeta el formato 'Apellido, Nombre'", () => {
    expect(apellidoDe("Gómez Pérez, Ana")).toBe("Gómez Pérez");
  });
  it("tolera vacío y undefined", () => {
    expect(apellidoDe("")).toBe("");
    expect(apellidoDe()).toBe("");
  });
});

describe("verNombre", () => {
  it("pasa a 'Apellido, Nombre'", () => {
    expect(verNombre("Ana María Gómez")).toBe("Gómez, Ana María");
  });
  it("normaliza la coma si ya viene invertido", () => {
    expect(verNombre("Gómez ,Ana")).toBe("Gómez, Ana");
  });
  it("deja igual un nombre de una sola palabra", () => {
    expect(verNombre("  Ana ")).toBe("Ana");
  });
});

describe("porApellido", () => {
  it("ordena por apellido sin importar tildes ni mayúsculas", () => {
    const lista = [{ nombre: "Zoe Álvarez" }, { nombre: "Ana zapata" }, { nombre: "Bea Alvarez" }];
    expect(lista.sort(porApellido).map((p) => p.nombre)).toEqual([
      "Bea Alvarez",
      "Zoe Álvarez",
      "Ana zapata",
    ]);
  });
});

describe("porGenero", () => {
  it("ordena primero varones, luego mujeres y al final sin género, manteniendo el orden por apellido", () => {
    const lista = [
      { nombre: "Ana Álvarez", sexo: "mujer" },
      { nombre: "Luis Zapata", sexo: "varon" },
      { nombre: "Cris Gómez", sexo: "" },
      { nombre: "Beto Acuña", sexo: "varon" },
      { nombre: "Zoe Báez", sexo: "mujer" },
    ];
    expect(lista.sort(porGenero).map((p) => p.nombre)).toEqual([
      "Beto Acuña",
      "Luis Zapata",
      "Ana Álvarez",
      "Zoe Báez",
      "Cris Gómez",
    ]);
  });
});

describe("fmtFecha", () => {
  it("pasa de ISO a dd/mm/aaaa", () => {
    expect(fmtFecha("2026-03-09")).toBe("09/03/2026");
  });
  it("devuelve vacío sin fecha", () => {
    expect(fmtFecha(null)).toBe("");
  });
});

describe("fechaISOLocal", () => {
  it("usa la fecha local y no la UTC", () => {
    // 4/12/2026 a las 21:00 hora local: en UTC ya es el 5.
    const fecha = new Date(2026, 11, 4, 21, 0, 0);
    const toISOString = vi.spyOn(fecha, "toISOString").mockReturnValue("2026-12-05T00:00:00.000Z");

    expect(fechaISOLocal(fecha)).toBe("2026-12-04");
    expect(toISOString).not.toHaveBeenCalled();
    toISOString.mockRestore();
  });

  it("sin argumentos devuelve la fecha de hoy", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 9, 8, 30));
    expect(fechaISOLocal()).toBe("2026-01-09");
    vi.useRealTimers();
  });
});

describe("fmtRelojNeto", () => {
  it("formatea mm:ss", () => {
    expect(fmtRelojNeto(0)).toBe("00:00");
    expect(fmtRelojNeto(125.9)).toBe("02:05");
    expect(fmtRelojNeto(3600)).toBe("60:00");
  });
  it("no muestra negativos ni falla con undefined", () => {
    expect(fmtRelojNeto(-10)).toBe("00:00");
    expect(fmtRelojNeto(undefined)).toBe("00:00");
  });
});

describe("calcularSegundosActuales", () => {
  afterEach(() => vi.useRealTimers());

  it("devuelve la base si el reloj está parado", () => {
    expect(calcularSegundosActuales({ reloj_segundos: 90, reloj_corriendo: false })).toBe(90);
    expect(calcularSegundosActuales(null)).toBe(0);
  });

  it("suma el tiempo transcurrido si el reloj corre", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-01T20:00:30Z"));
    const match = {
      reloj_segundos: 60,
      reloj_corriendo: true,
      reloj_actualizado_en: "2026-05-01T20:00:00Z",
    };
    expect(calcularSegundosActuales(match)).toBe(90);
  });
});

describe("sumarDiasISO", () => {
  it("cruza fin de mes y de año", () => {
    expect(sumarDiasISO("2026-01-31", 1)).toBe("2026-02-01");
    expect(sumarDiasISO("2026-12-25", 7)).toBe("2027-01-01");
  });
  it("respeta años bisiestos", () => {
    expect(sumarDiasISO("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("devuelve vacío sin fecha", () => {
    expect(sumarDiasISO("", 3)).toBe("");
  });
});

describe("sumarMinutosHora", () => {
  it("suma minutos", () => {
    expect(sumarMinutosHora("18:45", 30)).toBe("19:15");
  });
  it("da la vuelta a medianoche", () => {
    expect(sumarMinutosHora("23:30", 45)).toBe("00:15");
  });
  it("devuelve vacío sin hora", () => {
    expect(sumarMinutosHora("", 10)).toBe("");
  });
});
