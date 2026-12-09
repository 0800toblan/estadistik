import { describe, expect, it } from "vitest";
import { esFilaSucia, patchFila, upsertFila } from "./realtimeMerge";

describe("esFilaSucia", () => {
  const synced = [{ id: "s1", zona: "ataque", puntos: 1 }];

  it("detecta cuando una fila pendiente difiere de la sincronizada", () => {
    const pendingMod = [{ id: "s1", zona: "defensa", puntos: 1 }];
    expect(esFilaSucia("s1", synced, pendingMod)).toBe(true);
    expect(esFilaSucia("s2", synced, [{ id: "s1", zona: "ataque", puntos: 1 }, { id: "s2" }])).toBe(
      true,
    );
  });

  it("devuelve false cuando no hay pendiente o la fila coincide", () => {
    expect(esFilaSucia("s1", synced, null)).toBe(false);
    expect(esFilaSucia("s1", synced, [{ id: "s1", zona: "ataque", puntos: 1 }])).toBe(false);
  });
});

describe("upsertFila y patchFila", () => {
  it("inserta o actualiza sin mutar el arreglo original", () => {
    const base = [{ id: "1", a: 1 }];
    expect(upsertFila(base, { id: "2", a: 2 })).toEqual([
      { id: "1", a: 1 },
      { id: "2", a: 2 },
    ]);
    expect(patchFila(base, { id: "1", a: 9 })).toEqual([{ id: "1", a: 9 }]);
    expect(patchFila(base, { id: "99", a: 9 })).toEqual(base);
  });
});
