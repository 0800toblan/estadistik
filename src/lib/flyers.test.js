import { describe, expect, it } from "vitest";
import {
  DEFAULT_PROMO_FEATURES,
  FLYER_FORMATS,
  FLYER_TEMPLATES,
  FLYER_TEXT_LIMITS,
  PROMO_FEATURES,
  TOP_CATEGORIES,
  calcularTopEstadisticas,
  datosFlyerEnVivo,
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
      fecha: "2026-10-01", // fecha vieja simulando edición manual: igual es ronda 2
      hora: "18:00",
      lugar: "Polideportivo Norte",
      equipo_a_id: "t1",
      equipo_b_id: "t2",
      estado: "en_curso",
      periodo: 2,
      periodo_estado: "en_curso",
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
    // m3 (en_curso / reabierto): no debe contar en Tops ni como último finalizado de MVP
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
  it("expone formatos, 5 plantillas, límites de caracteres y features promo", () => {
    expect(FLYER_FORMATS.stories).toMatchObject({ width: 1080, height: 1920, short: "9:16" });
    expect(FLYER_FORMATS.feed).toMatchObject({ width: 1080, height: 1350, short: "4:5" });
    expect(Object.keys(FLYER_TEMPLATES)).toEqual(["tops", "mvp", "matchday", "en_vivo", "promo"]);
    expect(TOP_CATEGORIES.efectividad.minTirosLiga).toBe(5);
    expect(FLYER_TEXT_LIMITS).toMatchObject({
      titulo: 28,
      subtitulo: 48,
      etiqueta: 18,
      pie: 40,
    });
    expect(PROMO_FEATURES).toHaveLength(6);
    expect(PROMO_FEATURES.some((f) => f.id === "tv")).toBe(false);
    expect(DEFAULT_PROMO_FEATURES).toHaveLength(4);
  });
});

describe("calcularTopEstadisticas", () => {
  it("ordena top goleadores solo de finalizados y excluye en_curso y sexo en salida", () => {
    const tops = calcularTopEstadisticas(db, "l1", { categoria: "puntos", limite: 3 });
    expect(tops).toHaveLength(3);
    expect(tops.map((t) => t.player.id)).toEqual(["p2", "p4", "p1"]);
    expect(tops[0]).toMatchObject({ rank: 1, valor: 9, valorTexto: "9", partidos: 2 });
    expect(tops[0].sexoSimbolo).toBeUndefined();
    expect(tops.some((t) => t.player.id === "p5")).toBe(false);
  });

  it("filtra por rama y categoría de asistencias y rebotes", () => {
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
    expect(efLiga.some((t) => t.player.id === "p3")).toBe(false);
    expect(efLiga.map((t) => t.player.id)).toEqual(["p1", "p4", "p2"]);
    expect(efLiga[0].valorTexto).toBe("60%");
  });

  it("calcula top valoración exponiendo todas las estadísticas positivas", () => {
    const valTop = calcularTopEstadisticas(db, "l1", { categoria: "valoracion", jornada: 1 });
    expect(valTop[0].player.id).toBe("p2");
    expect(valTop[0].valor).toBe(31);
    expect(valTop[0].valorTexto).toBe("+31");
    expect(valTop[0].stats).toMatchObject({
      puntos: 9,
      asistencias: 8,
      rebotes: 5,
      robos: 5,
      positivas: 27,
      valoracion: 31,
    });
  });
});

describe("datosFlyerMvp", () => {
  it("devuelve MVPs varón y mujer de la jornada sin fechas en subtítulo", () => {
    const res = datosFlyerMvp(db, "l1", { modo: "jornada", jornada: 1 });
    expect(res.etiqueta).toBe("JORNADA 01");
    expect(res.subtituloSugerido).toBe("JORNADA 01 · VALORACIÓN");
    expect(res.mvps).toHaveLength(2);
    expect(res.mvps[0].player.id).toBe("p2");
    expect(res.mvps[1].player.id).toBe("p1");
  });

  it("por partido elige el último partido finalizado por orden de jornada (ignora reabiertos/en_curso)", () => {
    const ultimoAuto = datosFlyerMvp(db, "l1", { modo: "partido" });
    // m3 está en_curso, así que debe elegir m2 (último finalizado de jornada 1)
    expect(ultimoAuto.matchId).toBe("m2");
    expect(ultimoAuto.marcador).toBe("Escorpiones 5 - 9 Fosforitos");

    const m1Res = datosFlyerMvp(db, "l1", { modo: "partido", matchId: "m1" });
    expect(m1Res.marcador).toBe("La Patriada A 8 - 4 Escorpiones");
    expect(m1Res.mvps).toHaveLength(2);
  });
});

describe("datosFlyerMatchday y datosFlyerEnVivo", () => {
  it("elige la jornada en vivo en Matchday y omite fechas", () => {
    const auto = datosFlyerMatchday(db, "l1");
    expect(auto.jornadaNumero).toBe(2);
    expect(auto.etiqueta).toBe("JORNADA 02");
    expect(auto.lugarPrincipal).toBe("Polideportivo Norte");
    expect(auto.partidos).toHaveLength(1);
    expect(auto.partidos[0].fecha).toBeUndefined();
    expect(auto.partidos[0].numeroPartido).toBe(1);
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

  it("devuelve partido en curso, período y figuras para la plantilla En vivo", () => {
    const vivo = datosFlyerEnVivo(db, "l1");
    expect(vivo.match?.id).toBe("m3");
    expect(vivo.etiqueta).toBe("JORNADA 02");
    expect(vivo.periodoTexto).toBe("2DO TIEMPO");
    expect(vivo.scoreB).toBe(20);
    expect(vivo.destacados[0].player.id).toBe("p5");
  });
});

describe("defaultsTextoFlyer y nombreArchivoFlyer", () => {
  it("respeta límites de caracteres y genera defaults para promo y en_vivo", () => {
    const promo = defaultsTextoFlyer({
      tipo: "promo",
      ligaNombre: "Liga Super Larga De Korfball Metropolitano Buenos Aires",
    });
    expect(promo.titulo.length).toBeLessThanOrEqual(FLYER_TEXT_LIMITS.titulo);
    expect(promo.subtitulo.length).toBeLessThanOrEqual(FLYER_TEXT_LIMITS.subtitulo);
    expect(promo.etiqueta.length).toBeLessThanOrEqual(FLYER_TEXT_LIMITS.etiqueta);
    expect(promo.pie.length).toBeLessThanOrEqual(FLYER_TEXT_LIMITS.pie);

    const promoIdentidad = defaultsTextoFlyer({
      tipo: "promo_identidad",
      ligaNombre: "Liga Bonaerense",
    });
    expect(promoIdentidad.titulo).toBe("ESTADISTIK");
    expect(promoIdentidad.subtitulo).toBe("DATOS EN VIVO. CADA PARTIDO. CADA JUGADA.");
    expect(promoIdentidad.etiqueta).toBe("LIVE // TELEMETRY");
    expect(promoIdentidad.titulo.length).toBeLessThanOrEqual(FLYER_TEXT_LIMITS.titulo);

    const vivoDef = defaultsTextoFlyer({
      tipo: "en_vivo",
      ligaNombre: "Liga Bonaerense",
      enVivoData: { match: { id: "m3" }, etiqueta: "JORNADA 02", periodoTexto: "2DO TIEMPO" },
    });
    expect(vivoDef.titulo).toBe("PARTIDO EN VIVO");
    expect(vivoDef.etiqueta).toBe("JORNADA 02");

    const file = nombreArchivoFlyer({
      tipo: "matchday_cruce",
      formato: "stories",
      ligaNombre: "Liga Bonaerense",
      etiqueta: "Jornada 02",
      extra: "cruce-1",
    });
    expect(file).toBe("estadistik-matchday-cruce-jornada-02-cruce-1-liga-bonaerense-stories.png");
  });
});
