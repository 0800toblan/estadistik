// Motor de renderizado Canvas 2D para flyers PNG de Estadistik (1080x1920 y 1080x1350).

import { FLYER_FORMATS, TOP_CATEGORIES } from "./flyers";
import { verNombre } from "./formatters";

const PALETTE = {
  BG: "#0B0C0E",
  SURFACE: "#111317",
  ELEVATED: "#16191F",
  GRID: "#24272E",
  FLUOR: "#CCFF00",
  ON_FLUOR: "#0B0C0E",
  GOLD: "#E3A63E",
  TEXT: "#F4F4F6",
  MUTED: "#8E939E",
  FAINT: "#5C6270",
  TEAM_A: "#38BDF8",
  TEAM_B: "#F472B6",
  DANGER: "#FF4D4D",
};

const FONT_DISPLAY = '"Inter Tight", "Inter", system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';

function fitFontSize(ctx, text, maxWidth, startSize, minSize, makeFont) {
  let size = startSize;
  const content = String(text || "");
  while (size > minSize) {
    ctx.font = makeFont(size);
    if (ctx.measureText(content).width <= maxWidth) return size;
    size -= 2;
  }
  return minSize;
}

function truncateText(ctx, text, maxWidth) {
  const str = String(text || "");
  if (!str) return "";
  if (ctx.measureText(str).width <= maxWidth) return str;
  const ellipsis = "…";
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(str.slice(0, mid) + ellipsis).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return str.slice(0, Math.max(1, lo)) + ellipsis;
}

function drawCornerBrackets(ctx, x, y, w, h, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + size);
  ctx.lineTo(x, y);
  ctx.lineTo(x + size, y);
  // Top-right
  ctx.moveTo(x + w - size, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + size);
  // Bottom-left
  ctx.moveTo(x, y + h - size);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + size, y + h);
  // Bottom-right
  ctx.moveTo(x + w - size, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - size);
  ctx.stroke();
  ctx.restore();
}

function drawBackground(ctx, w, h) {
  ctx.fillStyle = PALETTE.BG;
  ctx.fillRect(0, 0, w, h);

  // Resplandor radial flúor suave arriba a la derecha
  const glow = ctx.createRadialGradient(w * 0.9, h * 0.08, 20, w * 0.9, h * 0.08, w * 0.85);
  glow.addColorStop(0, "rgba(204, 255, 0, 0.12)");
  glow.addColorStop(0.5, "rgba(204, 255, 0, 0.03)");
  glow.addColorStop(1, "rgba(11, 12, 14, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Resplandor dorado sutil abajo a la izquierda
  const goldGlow = ctx.createRadialGradient(w * 0.12, h * 0.92, 10, w * 0.12, h * 0.92, w * 0.65);
  goldGlow.addColorStop(0, "rgba(227, 166, 62, 0.07)");
  goldGlow.addColorStop(1, "rgba(11, 12, 14, 0)");
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, w, h);

  // Grilla técnica
  ctx.save();
  ctx.strokeStyle = PALETTE.GRID;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  const step = 90;
  ctx.beginPath();
  for (let x = step; x < w; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = step; y < h; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();
  ctx.restore();

  // Barra superior flúor
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(0, 0, w, 12);

  // Marcas de registro técnicas
  drawCornerBrackets(ctx, 36, 36, w - 72, h - 72, 20, PALETTE.GRID);
}

function drawHeader(ctx, w, padX, isFeed, textos) {
  const topY = isFeed ? 74 : 92;
  const contentW = w - padX * 2;

  // Marca izquierda
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(padX, topY + 2, 18, 18);

  ctx.font = `800 22px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.TEXT;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText("ESTADISTIK // KORFBALL", padX + 30, topY);

  // Pill de etiqueta a la derecha
  const etiqueta = String(textos?.etiqueta || "")
    .trim()
    .toUpperCase();
  if (etiqueta) {
    ctx.font = `800 20px ${FONT_MONO}`;
    const tagW = Math.min(contentW * 0.48, ctx.measureText(etiqueta).width + 36);
    const tagX = w - padX - tagW;
    ctx.fillStyle = PALETTE.FLUOR;
    ctx.fillRect(tagX, topY - 4, tagW, 38);
    ctx.fillStyle = PALETTE.ON_FLUOR;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, etiqueta, tagW - 20), tagX + tagW / 2, topY + 15);
  }

  // Título gigante display
  const titulo = String(textos?.titulo || "ESTADISTIK")
    .trim()
    .toUpperCase();
  const titleY = topY + (isFeed ? 54 : 68);
  const maxTitleSize = isFeed ? 84 : 96;
  const titleSize = fitFontSize(
    ctx,
    titulo,
    contentW,
    maxTitleSize,
    46,
    (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
  );
  ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.TEXT;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(truncateText(ctx, titulo, contentW), padX, titleY);

  // Subtítulo técnico
  const subtitulo = String(textos?.subtitulo || "")
    .trim()
    .toUpperCase();
  const subY = titleY + titleSize + (isFeed ? 10 : 14);
  if (subtitulo) {
    const subSize = fitFontSize(
      ctx,
      subtitulo,
      contentW,
      24,
      16,
      (sz) => `700 ${sz}px ${FONT_MONO}`,
    );
    ctx.font = `700 ${subSize}px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.fillText(truncateText(ctx, subtitulo, contentW), padX, subY);
  }

  const ruleY = subY + (subtitulo ? (isFeed ? 44 : 52) : 18);
  ctx.fillStyle = PALETTE.GRID;
  ctx.fillRect(padX, ruleY, contentW, 2);
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(padX, ruleY - 1, 112, 4);

  return ruleY + (isFeed ? 26 : 36);
}

function drawFooter(ctx, w, h, padX, isFeed, textos, formatInfo) {
  const footY = h - (isFeed ? 88 : 104);
  const contentW = w - padX * 2;

  ctx.fillStyle = PALETTE.GRID;
  ctx.fillRect(padX, footY, contentW, 2);

  const pie = String(textos?.pie || "ESTADISTIK")
    .trim()
    .toUpperCase();
  const badge = `[${formatInfo.short} // PNG]`;

  ctx.font = `700 20px ${FONT_MONO}`;
  const badgeW = ctx.measureText(badge).width;

  ctx.fillStyle = PALETTE.FLUOR;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(badge, w - padX, footY + 20);

  ctx.fillStyle = PALETTE.MUTED;
  ctx.textAlign = "left";
  ctx.fillText(truncateText(ctx, pie, contentW - badgeW - 24), padX, footY + 20);

  return footY - (isFeed ? 22 : 28);
}

function drawEmptyPanel(ctx, x, y, w, h, titulo, detalle) {
  ctx.fillStyle = PALETTE.SURFACE;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.GRID;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 38px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.TEXT;
  ctx.fillText(titulo, x + w / 2, y + h / 2 - 24);

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.MUTED;
  ctx.fillText(truncateText(ctx, detalle, w - 64), x + w / 2, y + h / 2 + 24);
}

function drawTopsBody(ctx, x, y, w, bottomLimit, isFeed, { tops = [], categoriaInfo }) {
  const availH = Math.max(240, bottomLimit - y);
  if (!tops || tops.length === 0) {
    drawEmptyPanel(
      ctx,
      x,
      y,
      w,
      Math.min(420, availH),
      "SIN DATOS SUFICIENTES",
      "FINALIZÁ PARTIDOS EN PLANILLA PARA GENERAR EL TOP",
    );
    return;
  }

  const cat = categoriaInfo || TOP_CATEGORIES.puntos;
  const count = tops.length;
  const gap = isFeed ? 14 : 20;
  const maxHeroH = isFeed ? 235 : 310;
  const heroH = count === 1 ? Math.min(360, availH) : Math.min(maxHeroH, availH * 0.34);
  const restCount = Math.max(0, count - 1);
  const restAvail = availH - heroH - gap * restCount;
  const rowH = restCount > 0 ? Math.min(isFeed ? 148 : 205, Math.floor(restAvail / restCount)) : 0;

  const leaderVal = Math.max(1, Number(tops[0]?.valor) || 1);

  tops.forEach((item, idx) => {
    const isFirst = idx === 0;
    const cardY = isFirst ? y : y + heroH + gap + (idx - 1) * (rowH + gap);
    const cardH = isFirst ? heroH : rowH;

    // Fondo tarjeta
    ctx.fillStyle = isFirst ? PALETTE.ELEVATED : PALETTE.SURFACE;
    ctx.fillRect(x, cardY, w, cardH);

    if (isFirst) {
      const heroGlow = ctx.createLinearGradient(x, cardY, x + w, cardY + cardH);
      heroGlow.addColorStop(0, "rgba(204, 255, 0, 0.14)");
      heroGlow.addColorStop(0.65, "rgba(204, 255, 0, 0.02)");
      heroGlow.addColorStop(1, "rgba(17, 19, 23, 0)");
      ctx.fillStyle = heroGlow;
      ctx.fillRect(x, cardY, w, cardH);
    }

    // Borde
    ctx.strokeStyle = isFirst ? PALETTE.FLUOR : PALETTE.GRID;
    ctx.lineWidth = isFirst ? 3 : 2;
    ctx.strokeRect(x, cardY, w, cardH);

    // Barra de ranking izquierda
    const rankW = isFirst ? 108 : 88;
    ctx.fillStyle = isFirst ? PALETTE.FLUOR : PALETTE.BG;
    ctx.fillRect(x, cardY, rankW, cardH);
    if (!isFirst) {
      ctx.fillStyle = PALETTE.GRID;
      ctx.fillRect(x + rankW, cardY, 2, cardH);
    }

    // Número de puesto
    ctx.fillStyle = isFirst ? PALETTE.ON_FLUOR : PALETTE.MUTED;
    ctx.font = `900 ${isFirst ? 56 : 42}px ${FONT_MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(item.rank).padStart(2, "0"), x + rankW / 2, cardY + cardH / 2);

    // Valor métrico a la derecha
    const valColW = isFirst ? 230 : 190;
    const valX = x + w - 28;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const valSize = isFirst ? (isFeed ? 84 : 96) : isFeed ? 54 : 64;
    ctx.font = `900 ${valSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = isFirst ? PALETTE.FLUOR : PALETTE.TEXT;
    ctx.fillText(item.valorTexto, valX, cardY + cardH / 2 - (isFirst ? 14 : 10));

    ctx.font = `800 ${isFirst ? 18 : 15}px ${FONT_MONO}`;
    ctx.fillStyle = isFirst ? PALETTE.GOLD : PALETTE.MUTED;
    ctx.fillText(cat.unit, valX, cardY + cardH / 2 + (isFirst ? 42 : 28));

    // Bloque central: Nombre, equipo y detalle
    const infoX = x + rankW + 26;
    const infoW = Math.max(180, w - rankW - valColW - 44);
    const nombreDisplay = verNombre(item.player?.nombre || "").toUpperCase();
    const equipoDisplay = (item.team?.nombre || "SIN EQUIPO").toUpperCase();
    const dorsal = item.player?.numero != null ? `#${item.player.numero} · ` : "";
    const metaTop = `${dorsal}${equipoDisplay}${item.sexoSimbolo ? ` · ${item.sexoSimbolo}` : ""}`;

    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    if (isFirst) {
      ctx.font = `800 18px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.FLUOR;
      ctx.fillText("LÍDER // PUESTO 01", infoX, cardY + 26);

      const nameSize = fitFontSize(
        ctx,
        nombreDisplay,
        infoW,
        isFeed ? 44 : 52,
        28,
        (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
      );
      ctx.font = `900 ${nameSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.TEXT;
      ctx.fillText(truncateText(ctx, nombreDisplay, infoW), infoX, cardY + 54);

      ctx.font = `700 20px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.MUTED;
      ctx.fillText(truncateText(ctx, metaTop, infoW), infoX, cardY + 54 + nameSize + 10);

      ctx.font = `600 19px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.GOLD;
      ctx.fillText(truncateText(ctx, item.secundario, infoW), infoX, cardY + cardH - 42);
    } else {
      const centerY = cardY + cardH / 2;
      const nameSize = fitFontSize(
        ctx,
        nombreDisplay,
        infoW,
        isFeed ? 30 : 36,
        22,
        (sz) => `800 ${sz}px ${FONT_DISPLAY}`,
      );
      ctx.font = `800 ${nameSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.TEXT;
      ctx.fillText(truncateText(ctx, nombreDisplay, infoW), infoX, centerY - nameSize - 6);

      ctx.font = `700 17px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.MUTED;
      ctx.fillText(truncateText(ctx, metaTop, infoW), infoX, centerY + 2);

      ctx.font = `600 16px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.FAINT;
      ctx.fillText(truncateText(ctx, item.secundario, infoW), infoX, centerY + 26);

      // Barra proporcional inferior sutil
      const ratio = Math.max(0.08, Math.min(1, (Number(item.valor) || 0) / leaderVal));
      ctx.fillStyle = PALETTE.GRID;
      ctx.fillRect(infoX, cardY + cardH - 12, infoW, 4);
      ctx.fillStyle = PALETTE.FLUOR;
      ctx.fillRect(infoX, cardY + cardH - 12, Math.round(infoW * ratio), 4);
    }
  });
}

function drawMvpBody(ctx, x, y, w, bottomLimit, isFeed, { mvpData }) {
  const availH = Math.max(240, bottomLimit - y);
  const mvps = mvpData?.mvps || [];

  if (mvps.length === 0) {
    drawEmptyPanel(
      ctx,
      x,
      y,
      w,
      Math.min(420, availH),
      "SIN MVP CALCULADO",
      "NECESITÁS ESTADÍSTICAS CARGADAS EN LA JORNADA O PARTIDO",
    );
    return;
  }

  let curY = y;
  if (mvpData?.marcador) {
    const bannerH = isFeed ? 56 : 68;
    ctx.fillStyle = PALETTE.SURFACE;
    ctx.fillRect(x, curY, w, bannerH);
    ctx.strokeStyle = PALETTE.GRID;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, curY, w, bannerH);

    ctx.font = `800 ${isFeed ? 20 : 24}px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.FLUOR;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      truncateText(ctx, mvpData.marcador.toUpperCase(), w - 40),
      x + w / 2,
      curY + bannerH / 2,
    );
    curY += bannerH + (isFeed ? 18 : 24);
  }

  const remainingH = Math.max(220, bottomLimit - curY);
  const gap = isFeed ? 20 : 28;
  const count = mvps.length;
  const maxCardH = count === 1 ? Math.min(620, remainingH) : Math.floor((remainingH - gap) / 2);
  const cardH = Math.min(isFeed ? 420 : 620, maxCardH);

  mvps.forEach((item, idx) => {
    const cardY = curY + idx * (cardH + gap);
    const isBest = idx === 0;
    const accent = isBest ? PALETTE.GOLD : PALETTE.FLUOR;
    const d = item.detalle;
    const valStr = d.valoracion > 0 ? `+${d.valoracion}` : String(d.valoracion);

    ctx.fillStyle = PALETTE.SURFACE;
    ctx.fillRect(x, cardY, w, cardH);

    const glow = ctx.createLinearGradient(x, cardY, x + w, cardY + cardH);
    glow.addColorStop(0, isBest ? "rgba(227, 166, 62, 0.14)" : "rgba(204, 255, 0, 0.09)");
    glow.addColorStop(0.7, "rgba(17, 19, 23, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x, cardY, w, cardH);

    ctx.strokeStyle = accent;
    ctx.lineWidth = isBest ? 3 : 2;
    ctx.strokeRect(x, cardY, w, cardH);

    // Barra superior de acento
    ctx.fillStyle = accent;
    ctx.fillRect(x, cardY, w, 8);

    const innerPad = isFeed ? 28 : 34;
    const innerX = x + innerPad;
    const innerW = w - innerPad * 2;

    // Pill categoría MVP
    const pillLabel = `★ ${item.etiquetaSexo || "MVP"}`;
    ctx.font = `800 20px ${FONT_MONO}`;
    const pillW = Math.min(innerW * 0.52, ctx.measureText(pillLabel).width + 32);
    const pillY = cardY + (isFeed ? 26 : 34);
    ctx.fillStyle = accent;
    ctx.fillRect(innerX, pillY, pillW, 38);
    ctx.fillStyle = PALETTE.ON_FLUOR;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, pillLabel, pillW - 16), innerX + pillW / 2, pillY + 19);

    // Caja de valoración a la derecha
    const valBoxW = 190;
    const valBoxH = isFeed ? 86 : 102;
    const valBoxX = x + w - innerPad - valBoxW;
    const valBoxY = cardY + (isFeed ? 24 : 30);
    ctx.fillStyle = PALETTE.BG;
    ctx.fillRect(valBoxX, valBoxY, valBoxW, valBoxH);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(valBoxX, valBoxY, valBoxW, valBoxH);

    ctx.font = `800 15px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("VALORACIÓN", valBoxX + valBoxW / 2, valBoxY + 12);

    ctx.font = `900 ${isFeed ? 42 : 50}px ${FONT_DISPLAY}`;
    ctx.fillStyle = accent;
    ctx.fillText(valStr, valBoxX + valBoxW / 2, valBoxY + 32);

    // Nombre jugador
    const nameAreaW = innerW - valBoxW - 24;
    const nombre = verNombre(item.player?.nombre || "").toUpperCase();
    const nameY = pillY + 52;
    const nameSize = fitFontSize(
      ctx,
      nombre,
      nameAreaW,
      isFeed ? 46 : 56,
      28,
      (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
    );
    ctx.font = `900 ${nameSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.TEXT;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(truncateText(ctx, nombre, nameAreaW), innerX, nameY);

    // Equipo y dorsal
    const dorsal = item.player?.numero != null ? `#${item.player.numero} · ` : "";
    const equipoStr = `${dorsal}${(item.team?.nombre || "SIN EQUIPO").toUpperCase()}`;
    ctx.font = `700 ${isFeed ? 20 : 22}px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.fillText(truncateText(ctx, equipoStr, innerW), innerX, nameY + nameSize + 10);

    // Grilla de 4 métricas abajo
    const statsH = isFeed ? 110 : 138;
    const statsY = cardY + cardH - innerPad - statsH;
    const statGap = 12;
    const colW = (innerW - statGap * 3) / 4;

    const efStr = d.tiros > 0 ? `${Math.round(d.efectividadPct)}%` : "—";
    const metricas = [
      {
        label: "GOLES",
        val: String(d.puntos),
        sub: d.tiros > 0 ? `${d.puntos}/${d.tiros} TIROS` : "",
      },
      { label: "EFECTIV.", val: efStr, sub: d.ajuste > 0 ? `+${d.ajuste} BONUS` : "TIRO" },
      { label: "ASIST.", val: String(d.asistencias), sub: "PASES GOL" },
      { label: "REB / REC", val: `${d.rebotes}/${d.recuperaciones}`, sub: `${d.negativas} NEG.` },
    ];

    metricas.forEach((m, mIdx) => {
      const bx = innerX + mIdx * (colW + statGap);
      ctx.fillStyle = PALETTE.BG;
      ctx.fillRect(bx, statsY, colW, statsH);
      ctx.strokeStyle = PALETTE.GRID;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, statsY, colW, statsH);

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `700 15px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.MUTED;
      ctx.fillText(m.label, bx + 16, statsY + 14);

      const mSize = fitFontSize(
        ctx,
        m.val,
        colW - 28,
        isFeed ? 36 : 44,
        22,
        (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
      );
      ctx.font = `900 ${mSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = mIdx === 0 ? accent : PALETTE.TEXT;
      ctx.fillText(m.val, bx + 16, statsY + (isFeed ? 40 : 48));

      if (m.sub) {
        ctx.font = `600 13px ${FONT_MONO}`;
        ctx.fillStyle = PALETTE.FAINT;
        ctx.fillText(truncateText(ctx, m.sub, colW - 28), bx + 16, statsY + statsH - 26);
      }
    });
  });
}

function estadoBadgePartido(p) {
  if (p.estado === "en_curso")
    return { label: "EN VIVO", color: PALETTE.FLUOR, bg: "rgba(204,255,0,0.12)" };
  if (p.estado === "finalizado") {
    return p.resultado?.empate
      ? { label: "EMPATE", color: PALETTE.GOLD, bg: "rgba(227,166,62,0.12)" }
      : { label: "FINAL", color: PALETTE.TEXT, bg: PALETTE.BG };
  }
  return { label: "PRÓXIMO", color: PALETTE.MUTED, bg: PALETTE.BG };
}

function drawMatchdayBody(ctx, x, y, w, bottomLimit, isFeed, { matchdayData }) {
  const partidos = matchdayData?.partidos || [];
  const availH = Math.max(240, bottomLimit - y);

  if (partidos.length === 0) {
    drawEmptyPanel(
      ctx,
      x,
      y,
      w,
      Math.min(420, availH),
      "SIN PARTIDOS EN LA JORNADA",
      "CARGÁ PARTIDOS EN LA LIGA PARA ARMAR EL MATCHDAY",
    );
    return;
  }

  const maxVisible = isFeed ? 6 : 8;
  const lista = partidos.slice(0, maxVisible);
  const ocultos = partidos.length - lista.length;
  const noteH = ocultos > 0 ? 40 : 0;
  const gap = lista.length >= 6 ? 12 : isFeed ? 16 : 22;
  const usableH = availH - noteH - gap * Math.max(0, lista.length - 1);
  const maxCardH = isFeed ? 200 : 250;
  const minCardH = 104;
  const cardH = Math.max(minCardH, Math.min(maxCardH, Math.floor(usableH / lista.length)));
  const compact = cardH < 135;

  lista.forEach((p, idx) => {
    const cardY = y + idx * (cardH + gap);
    const badge = estadoBadgePartido(p);
    const res = p.resultado || {
      jugado: false,
      golesA: 0,
      golesB: 0,
      empate: false,
      ganadorId: null,
    };
    const isLive = p.estado === "en_curso";

    ctx.fillStyle = PALETTE.SURFACE;
    ctx.fillRect(x, cardY, w, cardH);
    ctx.strokeStyle = isLive ? PALETTE.FLUOR : res.empate ? PALETTE.GOLD : PALETTE.GRID;
    ctx.lineWidth = isLive ? 3 : 2;
    ctx.strokeRect(x, cardY, w, cardH);

    // Barra lateral izquierda de color
    ctx.fillStyle = isLive ? PALETTE.FLUOR : res.empate ? PALETTE.GOLD : PALETTE.GRID;
    ctx.fillRect(x, cardY, 6, cardH);

    // Meta superior (fecha/hora/lugar + estado)
    const metaPadX = 28;
    const metaY = cardY + (compact ? 14 : 20);
    const metaParts = [p.fecha, p.hora ? `${p.hora} HS` : "", p.etapa, p.lugar].filter(Boolean);
    const metaStr = metaParts.join(" · ").toUpperCase() || `PARTIDO ${idx + 1}`;

    ctx.font = `700 ${compact ? 15 : 17}px ${FONT_MONO}`;
    const badgeW = Math.max(108, ctx.measureText(badge.label).width + 26);
    const badgeH = compact ? 26 : 30;
    const badgeX = x + w - metaPadX - badgeW;
    ctx.fillStyle = badge.bg;
    ctx.fillRect(badgeX, metaY - 4, badgeW, badgeH);
    ctx.strokeStyle = badge.color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(badgeX, metaY - 4, badgeW, badgeH);
    ctx.fillStyle = badge.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badge.label, badgeX + badgeW / 2, metaY - 4 + badgeH / 2);

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = PALETTE.MUTED;
    ctx.fillText(truncateText(ctx, metaStr, w - metaPadX * 2 - badgeW - 20), x + metaPadX, metaY);

    // Línea central: Equipo A — Score/VS — Equipo B
    const centerY = cardY + (compact ? cardH * 0.62 : cardH * 0.6);
    const centerBoxW = res.jugado ? (compact ? 156 : 186) : compact ? 96 : 112;
    const centerBoxH = compact ? 48 : 62;
    const centerBoxX = x + (w - centerBoxW) / 2;
    const centerBoxY = centerY - centerBoxH / 2;

    ctx.fillStyle = res.jugado ? PALETTE.BG : PALETTE.ELEVATED;
    ctx.fillRect(centerBoxX, centerBoxY, centerBoxW, centerBoxH);
    ctx.strokeStyle = isLive ? PALETTE.FLUOR : PALETTE.GRID;
    ctx.lineWidth = 2;
    ctx.strokeRect(centerBoxX, centerBoxY, centerBoxW, centerBoxH);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (res.jugado) {
      ctx.font = `900 ${compact ? 32 : 40}px ${FONT_DISPLAY}`;
      ctx.fillStyle = isLive ? PALETTE.FLUOR : res.empate ? PALETTE.GOLD : PALETTE.TEXT;
      ctx.fillText(`${res.golesA} - ${res.golesB}`, x + w / 2, centerY + 1);
    } else {
      ctx.font = `800 ${compact ? 20 : 24}px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.FLUOR;
      ctx.fillText("VS", x + w / 2, centerY + 1);
    }

    const teamMaxW = centerBoxX - (x + metaPadX) - 24;
    const nameA = (p.equipoA || "EQUIPO A").toUpperCase();
    const nameB = (p.equipoB || "EQUIPO B").toUpperCase();
    const baseSize = compact ? 26 : 34;

    const winA = res.jugado && res.ganadorId === p.equipoAId;
    const winB = res.jugado && res.ganadorId === p.equipoBId;

    const sizeA = fitFontSize(
      ctx,
      nameA,
      teamMaxW,
      baseSize,
      18,
      (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
    );
    ctx.font = `900 ${sizeA}px ${FONT_DISPLAY}`;
    ctx.fillStyle = winA ? PALETTE.FLUOR : res.empate ? PALETTE.GOLD : PALETTE.TEXT;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, nameA, teamMaxW), x + metaPadX, centerY);

    const sizeB = fitFontSize(
      ctx,
      nameB,
      teamMaxW,
      baseSize,
      18,
      (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
    );
    ctx.font = `900 ${sizeB}px ${FONT_DISPLAY}`;
    ctx.fillStyle = winB ? PALETTE.FLUOR : res.empate ? PALETTE.GOLD : PALETTE.TEXT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, nameB, teamMaxW), x + w - metaPadX, centerY);
  });

  if (ocultos > 0) {
    const noteY = y + lista.length * (cardH + gap);
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`+ ${ocultos} PARTIDO(S) MÁS EN ESTA JORNADA`, x + w / 2, noteY + 6);
  }
}

export function renderFlyerToCanvas(canvas, config) {
  if (!canvas || !config) return;
  const formatInfo = FLYER_FORMATS[config.formato] || FLYER_FORMATS.stories;
  const { width: w, height: h } = formatInfo;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const isFeed = formatInfo.id === "feed";
  const padX = 76;
  const contentW = w - padX * 2;

  drawBackground(ctx, w, h);
  const bodyTop = drawHeader(ctx, w, padX, isFeed, config.textos);
  const bodyBottom = drawFooter(ctx, w, h, padX, isFeed, config.textos, formatInfo);

  if (config.tipo === "mvp") {
    drawMvpBody(ctx, padX, bodyTop, contentW, bodyBottom, isFeed, config);
  } else if (config.tipo === "matchday") {
    drawMatchdayBody(ctx, padX, bodyTop, contentW, bodyBottom, isFeed, config);
  } else {
    drawTopsBody(ctx, padX, bodyTop, contentW, bodyBottom, isFeed, config);
  }
}

export function exportarFlyerBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (!canvas || typeof canvas.toBlob !== "function") {
      reject(new Error("Canvas no disponible para exportar."));
      return;
    }
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("No se pudo generar la imagen PNG."));
          return;
        }
        resolve(blob);
      },
      "image/png",
      1,
    );
  });
}

export async function descargarFlyerPNG(canvas, nombreArchivo = "estadistik-flyer.png") {
  const blob = await exportarFlyerBlob(canvas);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob;
}
