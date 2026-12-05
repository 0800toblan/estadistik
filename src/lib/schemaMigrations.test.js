import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// syncDb.js importa el cliente de Supabase; no lo necesitamos para leer COLUMNS.
vi.mock("./supabase", () => ({ supabase: {} }));

import { columnasPorTabla } from "./schemaMigrations";
import { COLUMNS } from "./syncDb";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

function sqlDeMigraciones() {
  return readdirSync(MIGRATIONS_DIR)
    .filter((archivo) => archivo.endsWith(".sql"))
    .sort()
    .map((archivo) => readFileSync(join(MIGRATIONS_DIR, archivo), "utf8"))
    .join("\n");
}

describe("columnasPorTabla", () => {
  it("lee columnas de create table y alter table, e ignora constraints", () => {
    const sql = `
      create table public.equipos (
        id uuid primary key,
        nombre text not null,
        unique (id, nombre),
        check (id is not null)
      );
      alter table public.equipos add column if not exists color text;
    `;

    const columnas = columnasPorTabla(sql);

    expect([...columnas.get("equipos")]).toEqual(["id", "nombre", "color"]);
  });
});

describe("COLUMNS contra migraciones", () => {
  it("cada columna de syncDb existe en supabase/migrations", () => {
    const enMigraciones = columnasPorTabla(sqlDeMigraciones());

    for (const [tabla, columnas] of Object.entries(COLUMNS)) {
      for (const columna of columnas) {
        expect(
          enMigraciones.get(tabla)?.has(columna.toLowerCase()),
          `Falta ${tabla}.${columna} en supabase/migrations`,
        ).toBe(true);
      }
    }
  });
});
