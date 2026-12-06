import { describe, expect, it } from "vitest";
import {
  TIMER_STAGES,
  calcularEstadoTimer,
  esEtapaDeJuego,
  etapaAnterior,
  inferirEtapa,
  restanteDeEtapa,
  siguienteEtapa,
} from "./timer";

describe("etapas del timer", () => {
  it("navega en orden entre las cuatro etapas", () => {
    expect(TIMER_STAGES.map((s) => s.id)).toEqual([
      "WARMUP",
      "FIRST_HALF",
      "HALFTIME",
      "SECOND_HALF",
    ]);
    expect(siguienteEtapa("WARMUP")).toBe("FIRST_HALF");
    expect(siguienteEtapa("FIRST_HALF")).toBe("HALFTIME");
    expect(siguienteEtapa("HALFTIME")).toBe("SECOND_HALF");
    expect(siguienteEtapa("SECOND_HALF")).toBeNull();

    expect(etapaAnterior("WARMUP")).toBeNull();
    expect(etapaAnterior("SECOND_HALF")).toBe("HALFTIME");
  });

  it("distingue etapas de juego de entrada en calor y entretiempo", () => {
    expect(esEtapaDeJuego("FIRST_HALF")).toBe(true);
    expect(esEtapaDeJuego("SECOND_HALF")).toBe(true);
    expect(esEtapaDeJuego("WARMUP")).toBe(false);
    expect(esEtapaDeJuego("HALFTIME")).toBe(false);
  });

  it("infiere etapa coherente en partidos previos sin timer_etapa", () => {
    expect(inferirEtapa({ estado: "pendiente", periodo: 1 })).toBe("WARMUP");
    expect(inferirEtapa({ estado: "en_curso", periodo: 1, periodo_estado: "en_curso" })).toBe(
      "FIRST_HALF",
    );
    expect(inferirEtapa({ estado: "en_curso", periodo: 1, periodo_estado: "finalizado" })).toBe(
      "HALFTIME",
    );
    expect(inferirEtapa({ estado: "en_curso", periodo: 2 })).toBe("SECOND_HALF");
  });
});

describe("calcularEstadoTimer", () => {
  it("descuenta segundos mientras está corriendo y calcula transcurrido", () => {
    const baseMs = Date.UTC(2026, 11, 6, 12, 0, 0);
    const match = {
      estado: "en_curso",
      timer_etapa: "FIRST_HALF",
      timer_duracion_seg: 1500,
      timer_restante_seg: 1400,
      reloj_corriendo: true,
      reloj_actualizado_en: new Date(baseMs).toISOString(),
      timer_version: 3,
      timer_actualizado_por: "planillero@liga.com",
    };

    const st = calcularEstadoTimer(match, baseMs + 15_000, 0);
    expect(st.restanteSeg).toBe(1385);
    expect(st.transcurridoSeg).toBe(115);
    expect(st.corriendo).toBe(true);
    expect(st.version).toBe(3);
    expect(st.actualizadoPor).toBe("planillero@liga.com");
  });

  it("aplica el offset de reloj del servidor para evitar desfase entre dispositivos", () => {
    const serverBaseMs = Date.UTC(2026, 11, 6, 12, 0, 0);
    const match = {
      estado: "en_curso",
      timer_etapa: "WARMUP",
      timer_duracion_seg: 900,
      timer_restante_seg: 900,
      reloj_corriendo: true,
      reloj_actualizado_en: new Date(serverBaseMs).toISOString(),
    };

    // El reloj local del dispositivo está 10s atrasado respecto al servidor -> offset +10_000 ms
    const clientNowMs = serverBaseMs - 5_000;
    const st = calcularEstadoTimer(match, clientNowMs, 10_000);
    expect(st.restanteSeg).toBe(895);
    expect(st.transcurridoSeg).toBe(5);
  });

  it("calcula cuenta regresiva de tiempo muerto y se desactiva al llegar a 0", () => {
    const baseMs = Date.UTC(2026, 11, 6, 12, 0, 0);
    const match = {
      estado: "en_curso",
      timer_etapa: "FIRST_HALF",
      timer_duracion_seg: 1500,
      timer_restante_seg: 1000,
      reloj_corriendo: false,
      timeout_activo: true,
      timeout_duracion_seg: 60,
      timeout_inicio_en: new Date(baseMs).toISOString(),
      timeout_equipo_id: "eq-a",
    };

    const aLos20 = calcularEstadoTimer(match, baseMs + 20_000);
    expect(aLos20.timeoutActivo).toBe(true);
    expect(aLos20.timeoutRestanteSeg).toBe(40);
    expect(aLos20.timeoutEquipoId).toBe("eq-a");

    const aLos65 = calcularEstadoTimer(match, baseMs + 65_000);
    expect(aLos65.timeoutActivo).toBe(false);
    expect(aLos65.timeoutRestanteSeg).toBe(0);
  });

  it("lee el tiempo restante guardado de cada etapa al cambiar entre tiempos", () => {
    const match = {
      timer_etapa: "FIRST_HALF",
      timer_etapas_restante: {
        WARMUP: 600,
        FIRST_HALF: 1420,
        HALFTIME: 297,
        SECOND_HALF: 1500,
      },
    };
    expect(restanteDeEtapa(match, "HALFTIME")).toBe(297);
    expect(restanteDeEtapa(match, "WARMUP")).toBe(600);
    expect(restanteDeEtapa(null, "HALFTIME")).toBe(300);
  });
});
