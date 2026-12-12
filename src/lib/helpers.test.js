import { afterEach, describe, expect, it, vi } from "vitest";
import { calcularResultadoFinal, uid } from "./helpers";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uid", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("usa crypto.randomUUID cuando existe", () => {
    vi.stubGlobal("crypto", {
      randomUUID: () => "11111111-2222-4333-8444-555555555555",
    });
    expect(uid()).toBe("11111111-2222-4333-8444-555555555555");
  });

  it("genera un UUID v4 válido sin randomUUID (http por IP)", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (bytes) => {
        bytes.fill(0xff);
        return bytes;
      },
    });

    const id = uid();

    expect(id).toMatch(UUID_V4);
    expect(id).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
  });

  it("sigue generando un UUID válido sin crypto", () => {
    vi.stubGlobal("crypto", undefined);
    expect(uid()).toMatch(UUID_V4);
  });
});

describe("calcularResultadoFinal", () => {
  const players = [
    { id: "p1", equipo_id: "eqA" },
    { id: "p2", equipo_id: "eqA" },
    { id: "p3", equipo_id: "eqB" },
  ];

  it("prioriza stats remotas frescas y conserva jugadores solo locales", () => {
    const localStats = [
      { partido_id: "m1", jugador_id: "p1", puntos: 2 },
      { partido_id: "m1", jugador_id: "p3", puntos: 1 },
    ];
    const remoteStats = [
      { jugador_id: "p1", puntos: 4 },
      { jugador_id: "p2", puntos: 3 },
    ];

    expect(
      calcularResultadoFinal({
        matchId: "m1",
        equipoAId: "eqA",
        equipoBId: "eqB",
        players,
        localStats,
        remoteStats,
      }),
    ).toEqual({ a: 7, b: 1 });
  });

  it("usa stats locales si remoteStats es null (modo offline)", () => {
    const localStats = [
      { partido_id: "m1", jugador_id: "p1", puntos: 5 },
      { partido_id: "m1", jugador_id: "p3", puntos: 4 },
      { partido_id: "m2", jugador_id: "p3", puntos: 9 },
    ];

    expect(
      calcularResultadoFinal({
        matchId: "m1",
        equipoAId: "eqA",
        equipoBId: "eqB",
        players,
        localStats,
        remoteStats: null,
      }),
    ).toEqual({ a: 5, b: 4 });
  });
});
