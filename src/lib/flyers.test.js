import { describe, expect, it } from "vitest";
import {
  FLYER_FORMATS,
  FLYER_TEMPLATES,
  TOP_CATEGORIES,
  calcularTopEstadisticas,
  datosFlyerMatchday,
  datosFlyerMvp,
  defaultsTextoFlyer,
  nombreArchivoFlyer,
} from "./flyers";

const db = {
  leagues: [{ id: "l1", nombre: "Liga Bonaerense" }],
  teams: [
    { id: "t1", liga_id: "l1", nombre: "La Patriada A" },
    { id: "t2", liga_id: "l1", nombre: "Escorpiones" },
    { id: "t3", liga_id: "l1", nombre: "Fosforitos" },
  ],
  players: [
    { id: "p1", equipo_id: "t1", nombre: "Juan Pérez", numero: 7, sexo: "varon" },
    { id: "p2", equipo_id: "t2", nombre: "Ana Gómez", numero: 10, sexo: "mujer" },
    { id: "p3", equipo_id: "t1", nombre: "Sofía Ruiz", numero: 4, sexo: "mujer" },
    { id: "p4", equipo_id: "t3", nombre: "Lucas Díaz", numero: 12, sexo: "varon" },
    { id: "p5", equipo_id: "t2", nombre: "Mateo Silva", numero: 9, sexo: "varon" },
  ],
  matches: [
    {
      id: "m1",
      liga_id: "l1",
      ronda: 1,
      fecha: "2026-10-10",
      hora: "18:00",
      lugar: "Polideportivo Sur",
      equipo_a_id: "t1",
      equipo_b_id: "t2",
      estado: "finalizado",
    },
    {
      id: "m2",
      liga_id: "l1",
      ronda: 1,
      fecha: "2026-10-10",
      hora: "19:30",
      lugar: "Polideportivo Sur",
      equipo_a_id: "t2",
      equipo_b_id: "t3",
      estado: "finalizado",
    },
    {
      id: "m3",
      liga_id: "l1",
      ronda: 2,
      fecha: "2026-10-17",
      hora: "18:00",
      lugar: "Polideportivo Norte",
      equipo_a_id: "t1",
      equipo_b_id: "t3",
      estado: "pendiente",
    },
  ],
  stats: [
    // m1 (finalizado)
    {
      partido_id: "m1",
      jugador_id: "p1",
      puntos: 6,
      tiros: 10,
      asistencias: 2,
      rebotes: 4,
      robos: 1,
      perdidas: 1,
    },
    {
      partido_id: "m1",
      jugador_id: "p2",
      puntos: 4,
      tiros: 8,
      asistencias: 5,
      rebotes: 3,
      robos: 4,
      perdidas: 0,
    },
    {
      partido_id: "m1",
      jugador_id: "p3",
      puntos: 2,
      tiros: 2, // 100% pero pocos tiros
      asistencias: 1,
      rebotes: 6,
      robos: 2,
    },
    // m2 (finalizado)
    {
      partido_id: "m2",
      jugador_id: "p2",
      puntos: 5,
      tiros: 10,
      asistencias: 3,
      rebotes: 2,
      robos: 1,
    },
    {
      partido_id: "m2",
      jugador_id: "p4",
      puntos: 9,
      tiros: 15,
      asistencias: 0,
      rebotes: 1,
      robos: 0,
      perdidas: 2,
    },
    // m3 (pendiente): no debe contar en Tops si incluirEnCurso=false
    {
      partido_id: "m3",
      jugador_id: "p5",
      puntos: 20,
      tiros: 20,
      asistencias: 10,
    },
  ],
};

describe("constantes de flyers", () => {
  it("expone formatos Stories 1080x1920 y Feed 1080x1350", () => {
    expect(FLYER_FORMATS.stories).toMatchObject({ width: 1080, height: 1920, short: "9:16" });
    expect(FLYER_FORMATS.feed).toMatchObject({ width: 1080, height: 1350, short: "4:5" });
    expect(Object.keys(FLYER_TEMPLATES)).toEqual(["tops", "mvp", "matchday"]);
    expect(TOP_CATEGORIES.efectividad.minTirosLiga).toBe(5);
  });
});

describe("calcularTopEstadisticas", () => {
  it("ordena top goleadores excluyendo partidos pendientes y respeta el límite", () => {
    const tops = calcularTopEstadisticas(db, "l1", { categoria: "puntos", limite: 3 });
    expect(tops).toHaveLength(3);
    expect(tops.map((t) => t.player.id)).toEqual(["p4", "p2", "p1"]);
    expect(tops[0]).toMatchObject({ rank: 1, valor: 9, valorTexto: "9", partidos: 1 });
    // p5 jugó solo en m3 pendiente
    expect(tops.some((t) => t.player.id === "p5")).toBe(false);
  });

  it("filtra por sexo y categoría de asistencias y rebotes", () => {
    const mujeresAsist = calcularTopEstadisticas(db, "l1", {
      categoria: "asistencias",
      sexo: "mujer",
    });
    expect(mujeresAsist.map((t) => t.player.id)).toEqual(["p2", "p3"]);
    expect(mujeresAsist[0].valor).toBe(8);

    const varonesReb = calcularTopEstadisticas(db, "l1", {
      categoria: "rebotes",
      sexo: "varon",
    });
    expect(varonesReb.map((t) => t.player.id)).toEqual(["p1", "p4"]);
    expect(varonesReb[0].valor).toBe(4);
  });

  it("exige mínimo de tiros para efectividad (5 en liga, 3 en jornada)", () => {
    const efLiga = calcularTopEstadisticas(db, "l1", { categoria: "efectividad" });
    // p3 tiene 2/2 (100%) pero <5 tiros: queda excluida
    expect(efLiga.some((t) => t.player.id === "p3")).toBe(false);
    // p1 6/10 (60%), p4 9/15 (60%, más goles), p2 9/18 (50%)
    expect(efLiga.map((t) => t.player.id)).toEqual(["p4", "p1", "p2"]);
    expect(efLiga[0].valorTexto).toBe("60%");
  });

  it("calcula top de valoración acumulada y filtra por jornada", () => {
    const valTop = calcularTopEstadisticas(db, "l1", { categoria: "valoracion", jornada: 1 });
    expect(valTop.length).toBeGreaterThan(0);
    // p2 jugó m1 (16 pos + 2 ef = 18) y m2 (11 pos + 2 ef = 13) -> 31
    expect(valTop[0].player.id).toBe("p2");
    expect(valTop[0].valor).toBe(31);
    expect(valTop[0].valorTexto).toBe("+31");
  });
});

describe("datosFlyerMvp", () => {
  it("devuelve MVPs varón y mujer de la jornada", () => {
    const res = datosFlyerMvp(db, "l1", { modo: "jornada", jornada: 1 });
    expect(res.etiqueta).toBe("JORNADA 01");
    expect(res.mvps).toHaveLength(2);
    expect(res.mvps[0].sexo).toBe("mujer");
    expect(res.mvps[0].player.id).toBe("p2");
    expect(res.mvps[1].sexo).toBe("varon");
    expect(res.mvps[1].player.id).toBe("p1");
  });

  it("devuelve MVP de un partido con marcador armado", () => {
    const res = datosFlyerMvp(db, "l1", { modo: "partido", matchId: "m1" });
    expect(res.marcador).toBe("La Patriada A 8 - 4 Escorpiones");
    expect(res.mvps).toHaveLength(2);
  });
});

describe("datosFlyerMatchday", () => {
  it("elige automáticamente la primera jornada pendiente si no hay en curso", () => {
    const auto = datosFlyerMatchday(db, "l1");
    expect(auto.jornadaNumero).toBe(2);
    expect(auto.etiqueta).toBe("JORNADA 02");
    expect(auto.lugarPrincipal).toBe("Polideportivo Norte");
    expect(auto.partidos).toHaveLength(1);
    expect(auto.partidos[0].resultado.jugado).toBe(false);
  });

  it("arma resultados y empates de una jornada específica", () => {
    const dbEmpate = {
      ...db,
      stats: [
        { partido_id: "m1", jugador_id: "p1", puntos: 5 },
        { partido_id: "m1", jugador_id: "p2", puntos: 5 },
      ],
    };
    const j1 = datosFlyerMatchday(dbEmpate, "l1", { jornada: 1 });
    expect(j1.jornadaNumero).toBe(1);
    expect(j1.partidos[0].resultado).toMatchObject({
      jugado: true,
      golesA: 5,
      golesB: 5,
      empate: true,
    });
  });
});

describe("defaultsTextoFlyer y nombreArchivoFlyer", () => {
  it("genera textos por defecto según plantilla y nombre de archivo normalizado", () => {
    const topsDef = defaultsTextoFlyer({
      tipo: "tops",
      ligaNombre: "Liga Bonaerense",
      categoria: "robos",
      sexo: "mujer",
      jornada: 3,
    });
    expect(topsDef.titulo).toBe("TOP RECUPERACIONES");
    expect(topsDef.etiqueta).toBe("JORNADA 03");
    expect(topsDef.subtitulo).toContain("RAMA FEMENINA");

    const file = nombreArchivoFlyer({
      tipo: "tops",
      formato: "stories",
      ligaNombre: "Liga Bonaerense",
      etiqueta: "Jornada 03",
    });
    expect(file).toBe("estadistik-tops-jornada-03-liga-bonaerense-stories.png");
  });
});
