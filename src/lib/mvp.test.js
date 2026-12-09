import { describe, expect, it } from "vitest";
import {
  MIN_TIROS_EFECTIVIDAD,
  ajusteEfectividad,
  calcularValoracion,
  mvpDeLaJornada,
  mvpDelPartido,
  mvpsDelPartidoPorGenero,
  mvpsPorJornada,
} from "./mvp";

describe("ajusteEfectividad", () => {
  it("devuelve 0 por debajo del mínimo de tiros", () => {
    expect(MIN_TIROS_EFECTIVIDAD).toBe(4);
    expect(ajusteEfectividad(3, 3)).toBe(0);
    expect(ajusteEfectividad(0, 2)).toBe(0);
  });

  it("aplica +2, +1, 0 y -1 según porcentaje de tiro", () => {
    expect(ajusteEfectividad(4, 10)).toBe(2); // 40%
    expect(ajusteEfectividad(3, 10)).toBe(1); // 30%
    expect(ajusteEfectividad(2, 10)).toBe(0); // 20%
    expect(ajusteEfectividad(1, 10)).toBe(-1); // 10%
  });
});

describe("calcularValoracion", () => {
  it("suma +1 positivas, resta -1 negativas y aplica ajuste de efectividad", () => {
    const res = calcularValoracion({
      puntos: 4,
      tiros: 10, // 40% -> +2
      asistencias: 2,
      rebotes: 3,
      robos: 1,
      perdidas: 2,
      free_pass: 1,
      penales: 0,
      amarillas: 0,
      rojas: 0,
    });
    expect(res.positivas).toBe(10);
    expect(res.negativas).toBe(3);
    expect(res.ajuste).toBe(2);
    expect(res.valoracion).toBe(9);
    expect(res.recuperaciones).toBe(1);
    expect(res.expulsado).toBe(false);
  });

  it("marca expulsado con roja o doble amarilla", () => {
    expect(calcularValoracion({ puntos: 5, rojas: 1 }).expulsado).toBe(true);
    expect(calcularValoracion({ puntos: 5, amarillas: 2 }).expulsado).toBe(true);
  });
});

describe("mvpDelPartido, mvpDeLaJornada y ranking por género", () => {
  const db = {
    teams: [
      { id: "t1", liga_id: "l1", nombre: "Escorpiones" },
      { id: "t2", liga_id: "l1", nombre: "Fosforitos" },
    ],
    players: [
      { id: "p1", equipo_id: "t1", nombre: "Juan Pérez", sexo: "varon" },
      { id: "p2", equipo_id: "t2", nombre: "Ana Gómez", sexo: "mujer" },
      { id: "p3", equipo_id: "t1", nombre: "Lucas Díaz", sexo: "varon" },
    ],
    matches: [
      { id: "m1", liga_id: "l1", ronda: 1, estado: "finalizado", fecha: "2026-12-01" },
      { id: "m2", liga_id: "l1", ronda: 2, estado: "pendiente", fecha: "2026-12-08" },
    ],
    stats: [
      // p1: expulsado -> queda fuera del MVP
      { partido_id: "m1", jugador_id: "p1", puntos: 4, tiros: 10, asistencias: 2, rojas: 1 },
      // p2 (mujer): +6 pos - 1 neg + 1 ef (3/10) = 6
      { partido_id: "m1", jugador_id: "p2", puntos: 3, tiros: 10, robos: 3, perdidas: 1 },
      // p3 (varon): +4 pos - 0 neg + 1 ef (2/8=25%) = 5
      { partido_id: "m1", jugador_id: "p3", puntos: 2, tiros: 8, rebotes: 2 },
    ],
  };

  it("excluye expulsados y entrega MVP varón y mujer con el mejor primero", () => {
    const porGenero = mvpsDelPartidoPorGenero(db, "m1");
    expect(porGenero).toHaveLength(2);
    expect(porGenero[0].sexo).toBe("mujer");
    expect(porGenero[0].player.id).toBe("p2");
    expect(porGenero[0].detalle.valoracion).toBe(6);

    expect(porGenero[1].sexo).toBe("varon");
    expect(porGenero[1].player.id).toBe("p3");
    expect(porGenero[1].detalle.valoracion).toBe(5);
  });

  it("calcula MVP varón y mujer de la jornada con el mejor primero", () => {
    expect(mvpDeLaJornada(db, [db.matches[1]])).toBeNull();
    expect(mvpDelPartido(db, "m2")).toBeNull();

    const lista = mvpsPorJornada(db, "l1");
    expect(lista).toHaveLength(1);
    expect(lista[0].jornada).toBe(1);
    expect(lista[0].mvps).toHaveLength(2);
    expect(lista[0].mvps[0].player.nombre).toBe("Ana Gómez");
    expect(lista[0].mvps[1].player.nombre).toBe("Lucas Díaz");
  });
});
