import { describe, it, expect } from "vitest";
import { buildQrMatchUrl, resolveMatchPermissions, resolveQrBaseOrigin } from "./qrMatchAccess";

describe("qrMatchAccess", () => {
  it("mantiene acceso completo para usuarios autenticados tradicionales", () => {
    const p = resolveMatchPermissions({
      matchId: "m1",
      baseCanEdit: true,
      isQrSession: false,
    });
    expect(p).toEqual({
      canEditAny: true,
      canEditLocal: true,
      canEditVisitante: true,
      canEditTimer: true,
      canEditPreMatch: true,
      lockedSide: null,
      timerOnlyMode: false,
      effectiveScope: "full",
    });
  });

  it("deniega edición si el QR pertenece a otro partido", () => {
    const p = resolveMatchPermissions({
      matchId: "m2",
      baseCanEdit: false,
      isQrSession: true,
      qrMatchId: "m1",
      qrScope: "full",
    });
    expect(p.canEditAny).toBe(false);
    expect(p.effectiveScope).toBe("viewer");
  });

  it("resuelve modo 1 login (full)", () => {
    const p = resolveMatchPermissions({
      matchId: "m1",
      isQrSession: true,
      qrMatchId: "m1",
      qrScope: "full",
    });
    expect(p.canEditLocal).toBe(true);
    expect(p.canEditVisitante).toBe(true);
    expect(p.canEditTimer).toBe(true);
    expect(p.timerOnlyMode).toBe(false);
    expect(p.lockedSide).toBe(null);
  });

  it("resuelve modo 2 logins (mesa + reloj)", () => {
    const mesa = resolveMatchPermissions({
      matchId: "m1",
      isQrSession: true,
      qrMatchId: "m1",
      qrScope: "mesa",
    });
    expect(mesa.canEditLocal).toBe(true);
    expect(mesa.canEditVisitante).toBe(true);
    expect(mesa.canEditTimer).toBe(false);
    expect(mesa.timerOnlyMode).toBe(false);

    const reloj = resolveMatchPermissions({
      matchId: "m1",
      isQrSession: true,
      qrMatchId: "m1",
      qrScope: "reloj",
    });
    expect(reloj.canEditLocal).toBe(false);
    expect(reloj.canEditVisitante).toBe(false);
    expect(reloj.canEditTimer).toBe(true);
    expect(reloj.timerOnlyMode).toBe(true);
    expect(reloj.canEditPreMatch).toBe(false);
  });

  it("resuelve modo 3 logins (local + visitante + reloj)", () => {
    const local = resolveMatchPermissions({
      matchId: "m1",
      isQrSession: true,
      qrMatchId: "m1",
      qrScope: "local",
    });
    expect(local.canEditLocal).toBe(true);
    expect(local.canEditVisitante).toBe(false);
    expect(local.canEditTimer).toBe(false);
    expect(local.lockedSide).toBe("L");

    const visitante = resolveMatchPermissions({
      matchId: "m1",
      isQrSession: true,
      qrMatchId: "m1",
      qrScope: "visitante",
    });
    expect(visitante.canEditLocal).toBe(false);
    expect(visitante.canEditVisitante).toBe(true);
    expect(visitante.canEditTimer).toBe(false);
    expect(visitante.lockedSide).toBe("V");
  });

  it("arma la URL de acceso QR compacta y sin barras duplicadas", () => {
    expect(buildQrMatchUrl("https://estadistik.vercel.app/", "m-1", "tok123")).toBe(
      "https://estadistik.vercel.app/?qr=tok123",
    );
  });

  it("usa la IP LAN en localhost y respeta el origen en producción", () => {
    expect(resolveQrBaseOrigin("http://localhost:5174", "http://192.168.1.40:5174", "")).toBe(
      "http://192.168.1.40:5174",
    );
    expect(
      resolveQrBaseOrigin(
        "http://localhost:5174",
        "http://192.168.1.40:5174",
        "http://192.168.0.12:5174/",
      ),
    ).toBe("http://192.168.0.12:5174");
    expect(
      resolveQrBaseOrigin("https://estadistik.vercel.app", "http://192.168.1.40:5174", ""),
    ).toBe("https://estadistik.vercel.app");
  });
});
