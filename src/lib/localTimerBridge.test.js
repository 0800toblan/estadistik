import { describe, expect, it } from "vitest";
import { mapearComandoATimerLocal } from "./localTimerBridge";

describe("mapearComandoATimerLocal", () => {
  it("traduce comandos principales de ESTADISTIK al protocolo de KORFBALL TIMER", () => {
    expect(mapearComandoATimerLocal("PLAY")).toEqual({ type: "PLAY" });
    expect(mapearComandoATimerLocal("PAUSE")).toEqual({ type: "PAUSE" });
    expect(mapearComandoATimerLocal("RESET_STAGE")).toEqual({ type: "RESET_STAGE" });
    expect(mapearComandoATimerLocal("SET_STAGE", { stage: "FIRST_HALF" })).toEqual({
      type: "SET_STAGE",
      stage: "FIRST_HALF",
    });
    expect(mapearComandoATimerLocal("START_TIMEOUT")).toEqual({ type: "START_TIMEOUT" });
    expect(mapearComandoATimerLocal("CANCEL_TIMEOUT")).toEqual({ type: "CANCEL_TIMEOUT" });
  });

  it("traduce +1m/+5m/+10m a ADD_MINUTES y descarta deltas no soportados", () => {
    expect(mapearComandoATimerLocal("ADD_SECONDS", { delta: 60 })).toEqual({
      type: "ADD_MINUTES",
      minutes: 1,
    });
    expect(mapearComandoATimerLocal("ADD_SECONDS", { delta: 10 })).toBeNull();
    expect(mapearComandoATimerLocal("DESCONOCIDO")).toBeNull();
  });
});
