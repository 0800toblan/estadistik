import { beforeEach, describe, expect, it, vi } from "vitest";

// Cliente de Supabase falso: registra cada upsert/update/insert/delete en `calls`.
const calls = [];
vi.mock("./supabase", () => ({
  supabase: {
    from: (table) => ({
      upsert: async (rows, opts) => {
        calls.push({ op: "upsert", table, rows, opts });
        return { error: null };
      },
      update: (row) => ({
        eq: async (col, id) => {
          calls.push({ op: "update", table, row, col, id });
          return { error: null };
        },
      }),
      insert: async (rows) => {
        calls.push({ op: "insert", table, rows });
        return { error: null };
      },
      delete: () => ({
        in: async (col, ids) => {
          calls.push({ op: "delete", table, ids });
          return { error: null };
        },
      }),
    }),
  },
}));

const { saveDiff } = await import("./syncDb");

const vacio = () => ({ leagues: [], teams: [], players: [], matches: [], stats: [] });

beforeEach(() => {
  calls.length = 0;
});

describe("saveDiff", () => {
  it("no sube nada si no hubo cambios", async () => {
    const db = { ...vacio(), leagues: [{ id: 1, nombre: "Liga" }] };
    await saveDiff(db, structuredClone(db));
    expect(calls).toEqual([]);
  });

  it("sube solo las filas que cambiaron y solo con las columnas de COLUMNS", async () => {
    const prev = {
      ...vacio(),
      teams: [
        { id: 1, liga_id: 1, nombre: "A" },
        { id: 2, liga_id: 1, nombre: "B" },
      ],
    };
    const next = {
      ...prev,
      teams: [prev.teams[0], { id: 2, liga_id: 1, nombre: "B2", campo_local: "x" }],
    };
    await saveDiff(prev, next);
    expect(calls).toEqual([
      {
        op: "upsert",
        table: "teams",
        rows: [{ id: 2, liga_id: 1, nombre: "B2", entrenador_nombre: null }],
        opts: undefined,
      },
    ]);
  });

  it("completa los DEFAULTS de columnas not null", async () => {
    const next = {
      ...vacio(),
      stats: [{ id: 5, partido_id: 1, jugador_id: 2, puntos: 3 }],
    };
    await saveDiff(vacio(), next);
    const [{ rows, opts }] = calls;
    expect(rows[0]).toMatchObject({
      en_cancha: false,
      free_pass: 0,
      rojas: 0,
      puntos: 3,
      zona: null,
    });
    expect(opts).toEqual({ onConflict: "partido_id,jugador_id" });
  });

  it("completa los DEFAULTS del reloj por tiempos en partidos nuevos", async () => {
    const next = {
      ...vacio(),
      matches: [
        {
          id: 9,
          liga_id: 1,
          equipo_a_id: 2,
          equipo_b_id: 3,
          fecha: "2026-03-09",
          estado: "pendiente",
        },
      ],
    };
    await saveDiff(vacio(), next);
    expect(calls[0].rows[0]).toMatchObject({
      periodo: 1,
      periodo_estado: "pendiente",
      periodo_base_segundos: 0,
      reloj_segundos: 0,
      reloj_corriendo: false,
      fase: "liga",
      ronda: null,
      zona: null,
      etapa: null,
    });
  });

  it("renombra una liga existente con update, no con upsert", async () => {
    const prev = {
      ...vacio(),
      leagues: [{ id: 1, nombre: "Liga", organizador_id: "u1" }],
    };
    const next = {
      ...prev,
      leagues: [{ ...prev.leagues[0], nombre: "Liga nueva" }],
    };
    await saveDiff(prev, next);
    expect(calls).toEqual([
      {
        op: "update",
        table: "leagues",
        row: { id: 1, nombre: "Liga nueva", organizador_id: "u1" },
        col: "id",
        id: 1,
      },
    ]);
  });

  it("crea ligas nuevas con insert y edita las existentes con update", async () => {
    const prev = {
      ...vacio(),
      leagues: [{ id: 1, nombre: "Liga", organizador_id: "u1" }],
    };
    const next = {
      ...vacio(),
      leagues: [
        { id: 1, nombre: "Liga renombrada", organizador_id: "u1" },
        { id: 2, nombre: "Liga nueva", organizador_id: null },
      ],
    };
    await saveDiff(prev, next);
    expect(calls).toEqual([
      {
        op: "update",
        table: "leagues",
        row: { id: 1, nombre: "Liga renombrada", organizador_id: "u1" },
        col: "id",
        id: 1,
      },
      {
        op: "insert",
        table: "leagues",
        rows: [{ id: 2, nombre: "Liga nueva", organizador_id: null }],
      },
    ]);
  });

  it("deduplica stats por partido y jugador, quedándose con la última", async () => {
    const next = {
      ...vacio(),
      stats: [
        { id: 1, partido_id: 1, jugador_id: 2, puntos: 1 },
        { id: 2, partido_id: 1, jugador_id: 2, puntos: 4 },
      ],
    };
    await saveDiff(vacio(), next);
    expect(calls[0].rows).toHaveLength(1);
    expect(calls[0].rows[0].puntos).toBe(4);
  });

  it("borra las filas que ya no están, de hijos a padres", async () => {
    const prev = {
      ...vacio(),
      leagues: [{ id: 1, nombre: "Liga" }],
      teams: [{ id: 7, liga_id: 1, nombre: "A" }],
    };
    await saveDiff(prev, vacio());
    expect(calls).toEqual([
      { op: "delete", table: "teams", ids: [7] },
      { op: "delete", table: "leagues", ids: [1] },
    ]);
  });

  it("en partidos existentes solo envía columnas modificadas sin pisar el timer", async () => {
    const prev = {
      ...vacio(),
      matches: [
        {
          id: "m1",
          liga_id: 1,
          equipo_a_id: 2,
          equipo_b_id: 3,
          fecha: "2026-03-09",
          estado: "en_curso",
          timer_version: 5,
          timer_restante_seg: 900,
          timer_etapas_restante: { FIRST_HALF: 900 },
          planillero_nombre: null,
        },
      ],
    };
    const next = {
      ...prev,
      matches: [
        {
          ...prev.matches[0],
          timer_etapas_restante: { FIRST_HALF: 900 }, // nueva referencia, mismo valor
          planillero_nombre: "Juan Pérez",
        },
      ],
    };
    await saveDiff(prev, next);
    expect(calls).toEqual([
      {
        op: "update",
        table: "matches",
        row: { planillero_nombre: "Juan Pérez" },
        col: "id",
        id: "m1",
      },
    ]);
  });
});
