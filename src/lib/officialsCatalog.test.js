import { afterEach, describe, expect, it, vi } from "vitest";
import {
  OFFICIAL_SIGNATURE_ROLES,
  buildOfficialsCatalog,
  buildPlanillasAppUrl,
  canonicalPersonKey,
  hasSamePerson,
  officialCatalogKey,
  sortOfficialSignatureRows,
} from "./officialsCatalog";

describe("officialsCatalog", () => {
  it("deduplica y ordena autoridades desde catálogo, firmas previas y partidos", () => {
    const res = buildOfficialsCatalog({
      catalogRows: [
        { rol: "entrenador", nombre: "Laura Gómez" },
        { rol: "arbitro", nombre: "Carlos Pérez" },
        { rol: "planillero", nombre: "Ana   Ruiz" },
      ],
      signatureRows: [
        { rol: "entrenador_a", nombre_firmante: "laura gómez" },
        { rol: "entrenador_b", nombre_firmante: "Martín Díaz" },
        { rol: "arbitro_2", nombre_firmante: "Sofía Paz" },
        { rol: "jugador", nombre_firmante: "No Debe Entrar" },
      ],
      matchRows: [{ planillero_nombre: "Ana Ruiz · Bruno Sosa · SoloNombre" }],
    });

    expect(res.entrenador).toEqual(["Laura Gómez", "Martín Díaz"]);
    expect(res.arbitro).toEqual(["Carlos Pérez", "Sofía Paz"]);
    expect(res.planillero).toEqual(["Ana Ruiz", "Bruno Sosa"]);
  });

  it("excluye nombres eliminados/ocultos del catálogo", () => {
    const res = buildOfficialsCatalog({
      catalogRows: [
        { rol: "arbitro", nombre: "Carlos Pérez" },
        { rol: "arbitro", nombre: "Sofía Paz" },
      ],
      hiddenKeys: [officialCatalogKey("arbitro", "Carlos Pérez")],
    });
    expect(res.arbitro).toEqual(["Sofía Paz"]);
  });

  it("evita duplicados aunque nombre y apellido se ingresen al revés o sin tildes", () => {
    expect(canonicalPersonKey("Juan Pérez")).toBe(canonicalPersonKey("Perez Juan"));
    expect(hasSamePerson(["María Laura Gómez"], "Gomez Maria Laura")).toBe(true);

    const res = buildOfficialsCatalog({
      catalogRows: [
        { rol: "arbitro", nombre: "Juan Pérez" },
        { rol: "arbitro", nombre: "Perez Juan" },
      ],
      signatureRows: [{ rol: "arbitro_1", nombre_firmante: "JUAN PEREZ" }],
    });
    expect(res.arbitro).toEqual(["Juan Pérez"]);
  });

  it("ordena filas de firmas de autoridades según OFFICIAL_SIGNATURE_ROLES", () => {
    const sorted = sortOfficialSignatureRows([
      { rol: "planillero" },
      { rol: "arbitro_1" },
      { rol: "entrenador_b" },
      { rol: "entrenador_a" },
    ]);
    expect(sorted.map((r) => r.rol)).toEqual([
      "entrenador_a",
      "entrenador_b",
      "arbitro_1",
      "planillero",
    ]);
    expect(OFFICIAL_SIGNATURE_ROLES).not.toContain("jugador");
  });

  afterEach(() => vi.unstubAllGlobals());

  it("construye la URL de la app de firmas con ?match= limpio", () => {
    expect(buildPlanillasAppUrl("m-123", "https://planillas.ejemplo.com/")).toBe(
      "https://planillas.ejemplo.com?match=m-123",
    );
    expect(buildPlanillasAppUrl("", "https://planillas.ejemplo.com/")).toBe(
      "https://planillas.ejemplo.com",
    );
  });

  it("apunta a :5175 en localhost y a producción fuera de localhost si no hay baseUrl", () => {
    vi.stubGlobal("window", { location: { hostname: "localhost" } });
    expect(buildPlanillasAppUrl("m-123")).toBe("http://localhost:5175?match=m-123");

    vi.stubGlobal("window", { location: { hostname: "estadistik.vercel.app" } });
    expect(buildPlanillasAppUrl("m-123")).toBe("https://korfball-planillas.vercel.app?match=m-123");
  });
});
