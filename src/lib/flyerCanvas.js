// Motor de renderizado Canvas 2D para flyers PNG de Estadistik (1080x1920 y 1080x1350).

import { APP_PUBLIC_URL, FLYER_FORMATS, TOP_CATEGORIES, urlPublicaApp } from "./flyers";
import { verNombre } from "./formatters";
import { generarMatrizQR } from "./qrCode";

const PALETTE = {
  BG: "#0B0C0E",
  SURFACE: "#111317",
  ELEVATED: "#16191F",
  GRID: "#24272E",
  FLUOR: "#CCFF00",
  ON_FLUOR: "#0B0C0E",
  GOLD: "#E3A63E",
  TEXT: "#F4F4F6",
  DRAW: "#C8CCD4",
  MUTED: "#8E939E",
  FAINT: "#5C6270",
  TEAM_A: "#38BDF8",
  TEAM_B: "#E3A63E",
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

function wrapTextLines(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = "";

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      lines.push(truncateText(ctx, word, maxWidth));
      current = "";
    } else if (lines.length + 1 >= maxLines) {
      const rest = [current, ...words.slice(i)].join(" ");
      lines.push(truncateText(ctx, rest, maxWidth));
      current = "";
      break;
    } else {
      lines.push(current);
      current = word;
    }
    if (lines.length >= maxLines) break;
  }

  if (current && lines.length < maxLines) {
    lines.push(truncateText(ctx, current, maxWidth));
  }
  return lines.slice(0, maxLines);
}

function drawCornerBrackets(ctx, x, y, w, h, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + size);
  ctx.lineTo(x, y);
  ctx.lineTo(x + size, y);

  ctx.moveTo(x + w - size, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + size);

  ctx.moveTo(x, y + h - size);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + size, y + h);

  ctx.moveTo(x + w - size, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - size);
  ctx.stroke();
  ctx.restore();
}

function drawBackground(ctx, w, h) {
  ctx.fillStyle = PALETTE.BG;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.9, h * 0.08, 20, w * 0.9, h * 0.08, w * 0.85);
  glow.addColorStop(0, "rgba(204, 255, 0, 0.12)");
  glow.addColorStop(0.5, "rgba(204, 255, 0, 0.03)");
  glow.addColorStop(1, "rgba(11, 12, 14, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const goldGlow = ctx.createRadialGradient(w * 0.12, h * 0.92, 10, w * 0.12, h * 0.92, w * 0.65);
  goldGlow.addColorStop(0, "rgba(227, 166, 62, 0.07)");
  goldGlow.addColorStop(1, "rgba(11, 12, 14, 0)");
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, w, h);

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

  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(0, 0, w, 12);

  drawCornerBrackets(ctx, 36, 36, w - 72, h - 72, 20, PALETTE.GRID);
}

function drawHeader(ctx, w, padX, isFeed, textos) {
  const topY = isFeed ? 72 : 90;
  const contentW = w - padX * 2;

  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(padX, topY + 2, 18, 18);

  ctx.font = `800 22px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.TEXT;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText("ESTADISTIK // KORFBALL", padX + 30, topY);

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

  const titulo = String(textos?.titulo || "ESTADISTIK")
    .trim()
    .toUpperCase();
  const titleY = topY + (isFeed ? 52 : 66);
  const maxTitleSize = isFeed ? 82 : 94;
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

  const subtitulo = String(textos?.subtitulo || "")
    .trim()
    .toUpperCase();
  const subY = titleY + titleSize + (isFeed ? 10 : 14);
  if (subtitulo) {
    const subSize = fitFontSize(
      ctx,
      subtitulo,
      contentW,
      23,
      16,
      (sz) => `700 ${sz}px ${FONT_MONO}`,
    );
    ctx.font = `700 ${subSize}px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.fillText(truncateText(ctx, subtitulo, contentW), padX, subY);
  }

  const ruleY = subY + (subtitulo ? (isFeed ? 42 : 50) : 18);
  ctx.fillStyle = PALETTE.GRID;
  ctx.fillRect(padX, ruleY, contentW, 2);
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(padX, ruleY - 1, 112, 4);

  return ruleY + (isFeed ? 24 : 32);
}

// Footer limpio: sin relación de aspecto ni extensión de archivo
function drawFooter(ctx, w, h, padX, isFeed, textos) {
  const footY = h - (isFeed ? 84 : 96);
  const contentW = w - padX * 2;

  ctx.fillStyle = PALETTE.GRID;
  ctx.fillRect(padX, footY, contentW, 2);

  const pie = String(textos?.pie || "ESTADISTIK")
    .trim()
    .toUpperCase();
  const brand = "ESTADISTIK";

  ctx.font = `800 19px ${FONT_MONO}`;
  const brandW = ctx.measureText(brand).width;

  ctx.fillStyle = PALETTE.FLUOR;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(brand, w - padX, footY + 20);

  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.MUTED;
  ctx.textAlign = "left";
  ctx.fillText(truncateText(ctx, pie, contentW - brandW - 24), padX, footY + 20);

  return footY - (isFeed ? 20 : 24);
}

function drawQrMatrix(ctx, texto, x, y, boxSize) {
  const qr = generarMatrizQR(texto);
  const quiet = 2;
  const totalModules = qr.size + quiet * 2;
  const cell = Math.max(2, Math.floor(boxSize / totalModules));
  const actualSize = cell * totalModules;
  const offsetX = x + Math.floor((boxSize - actualSize) / 2);
  const offsetY = y + Math.floor((boxSize - actualSize) / 2);

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(x, y, boxSize, boxSize);

  ctx.fillStyle = PALETTE.ON_FLUOR;
  for (let r = 0; r < qr.size; r += 1) {
    for (let c = 0; c < qr.size; c += 1) {
      if (qr.modules[r][c]) {
        ctx.fillRect(offsetX + (c + quiet) * cell, offsetY + (r + quiet) * cell, cell, cell);
      }
    }
  }
}

function drawQrStrip(ctx, x, bottomLimit, w, qrUrl, headline, subline) {
  const stripH = 166;
  const stripY = bottomLimit - stripH;
  const pad = 16;
  const qrSize = stripH - pad * 2;

  ctx.fillStyle = PALETTE.SURFACE;
  ctx.fillRect(x, stripY, w, stripH);
  ctx.strokeStyle = PALETTE.FLUOR;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, stripY, w, stripH);

  drawQrMatrix(ctx, qrUrl, x + pad, stripY + pad, qrSize);

  const textX = x + pad + qrSize + 24;
  const textW = w - (qrSize + pad * 2 + 36);

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `800 17px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillText(truncateText(ctx, headline, textW), textX, stripY + 26);

  ctx.font = `900 30px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.TEXT;
  ctx.fillText(truncateText(ctx, subline, textW), textX, stripY + 54);

  const hostLabel = qrUrl.replace(/^https?:\/\//i, "").toUpperCase();
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.MUTED;
  ctx.fillText(truncateText(ctx, hostLabel, textW), textX, stripY + stripH - 42);

  return stripY - 22;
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

function top3DetailMetrics(item, isValoracion) {
  const s = item.stats || {};
  const efStr = s.tiros > 0 ? `${Math.round(s.efectividadPct || 0)}%` : "—";
  if (isValoracion) {
    return [
      { label: "GOLES", val: String(s.puntos ?? 0), accent: true },
      { label: "ASIST.", val: String(s.asistencias ?? 0), accent: false },
      { label: "REBOTES", val: String(s.rebotes ?? 0), accent: false },
      { label: "RECUP.", val: String(s.robos ?? 0), accent: false },
    ];
  }
  return [
    { label: "GOLES", val: String(s.puntos ?? 0), accent: true },
    { label: "EFECTIV.", val: efStr, accent: false },
    { label: "ASIST.", val: String(s.asistencias ?? 0), accent: false },
    { label: "REB / REC", val: `${s.rebotes ?? 0}/${s.robos ?? 0}`, accent: false },
  ];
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
  const isValoracion = cat.key === "valoracion";
  const isTop3 = tops.length <= 3;
  const count = tops.length;
  const gap = isFeed ? 14 : 20;

  let heroH;
  let rowH;
  if (isTop3) {
    const usable = availH - gap * (count - 1);
    const maxCard = isFeed ? 320 : 410;
    const evenH = Math.min(maxCard, Math.floor(usable / count));
    heroH = evenH;
    rowH = evenH;
  } else {
    const maxHeroH = isFeed ? 226 : 292;
    heroH = Math.min(maxHeroH, availH * 0.34);
    const restCount = count - 1;
    const restAvail = availH - heroH - gap * restCount;
    rowH = Math.min(isFeed ? 148 : 204, Math.floor(restAvail / restCount));
  }

  const leaderVal = Math.max(1, Number(tops[0]?.valor) || 1);

  tops.forEach((item, idx) => {
    const isFirst = idx === 0;
    const cardY = isFirst ? y : y + heroH + gap + (idx - 1) * (rowH + gap);
    const cardH = isFirst ? heroH : rowH;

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

    ctx.strokeStyle = isFirst ? PALETTE.FLUOR : PALETTE.GRID;
    ctx.lineWidth = isFirst ? 3 : 2;
    ctx.strokeRect(x, cardY, w, cardH);

    const rankW = isFirst ? 104 : 88;
    ctx.fillStyle = isFirst ? PALETTE.FLUOR : PALETTE.BG;
    ctx.fillRect(x, cardY, rankW, cardH);
    if (!isFirst) {
      ctx.fillStyle = PALETTE.GRID;
      ctx.fillRect(x + rankW, cardY, 2, cardH);
    }

    ctx.fillStyle = isFirst ? PALETTE.ON_FLUOR : PALETTE.MUTED;
    ctx.font = `900 ${isFirst ? 52 : 40}px ${FONT_MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(item.rank).padStart(2, "0"), x + rankW / 2, cardY + cardH / 2);

    const valColW = isFirst ? 210 : 176;
    const valX = x + w - 26;
    const valCenterY = isTop3 ? cardY + 76 : cardY + cardH / 2;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const valSize = isFirst ? (isFeed ? 76 : 88) : isFeed ? 52 : 62;
    ctx.font = `900 ${valSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = isFirst ? PALETTE.FLUOR : PALETTE.TEXT;
    ctx.fillText(item.valorTexto, valX, valCenterY - (isFirst ? 12 : 8));

    ctx.font = `800 ${isFirst ? 17 : 15}px ${FONT_MONO}`;
    ctx.fillStyle = isFirst ? PALETTE.GOLD : PALETTE.MUTED;
    ctx.fillText(cat.unit, valX, valCenterY + (isFirst ? 38 : 26));

    const infoX = x + rankW + 24;
    const infoW = Math.max(180, w - rankW - valColW - 40);
    const nombreDisplay = verNombre(item.player?.nombre || "").toUpperCase();
    const equipoDisplay = (item.team?.nombre || "SIN EQUIPO").toUpperCase();
    const dorsal = item.player?.numero != null ? `#${item.player.numero} · ` : "";
    // Sin símbolo de sexo en la tarjeta del jugador
    const metaTop = `${dorsal}${equipoDisplay}`;

    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    if (isTop3) {
      const topLabel = isFirst
        ? "LÍDER // PUESTO 01"
        : `PUESTO ${String(item.rank).padStart(2, "0")}`;
      ctx.font = `800 16px ${FONT_MONO}`;
      ctx.fillStyle = isFirst ? PALETTE.FLUOR : PALETTE.GOLD;
      ctx.fillText(topLabel, infoX, cardY + 20);

      const nameSize = fitFontSize(
        ctx,
        nombreDisplay,
        infoW,
        isFeed ? 40 : 48,
        26,
        (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
      );
      ctx.font = `900 ${nameSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.TEXT;
      ctx.fillText(truncateText(ctx, nombreDisplay, infoW), infoX, cardY + 46);

      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.MUTED;
      ctx.fillText(truncateText(ctx, metaTop, infoW), infoX, cardY + 46 + nameSize + 8);

      ctx.font = `600 17px ${FONT_MONO}`;
      ctx.fillStyle = isFirst ? PALETTE.GOLD : PALETTE.FAINT;
      ctx.fillText(truncateText(ctx, item.secundario, infoW), infoX, cardY + 46 + nameSize + 36);

      // Barra de 4 estadísticas relevantes abajo dentro de la tarjeta (Top 3)
      const metrics = top3DetailMetrics(item, isValoracion);
      const boxH = isFeed ? 76 : 92;
      const boxY = cardY + cardH - boxH - 18;
      const boxTotalW = w - rankW - 48;
      const boxGap = 10;
      const colW = (boxTotalW - boxGap * 3) / 4;

      metrics.forEach((m, mIdx) => {
        const bx = infoX + mIdx * (colW + boxGap);
        ctx.fillStyle = PALETTE.BG;
        ctx.fillRect(bx, boxY, colW, boxH);
        ctx.strokeStyle = isFirst && m.accent ? PALETTE.FLUOR : PALETTE.GRID;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, boxY, colW, boxH);

        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.font = `700 13px ${FONT_MONO}`;
        ctx.fillStyle = PALETTE.MUTED;
        ctx.fillText(m.label, bx + 12, boxY + 10);

        ctx.font = `900 ${isFeed ? 26 : 32}px ${FONT_DISPLAY}`;
        ctx.fillStyle = m.accent ? (isFirst ? PALETTE.FLUOR : PALETTE.GOLD) : PALETTE.TEXT;
        ctx.fillText(m.val, bx + 12, boxY + (isFeed ? 34 : 40));
      });
    } else if (isFirst) {
      ctx.font = `800 18px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.FLUOR;
      ctx.fillText("LÍDER // PUESTO 01", infoX, cardY + 22);

      const nameSize = fitFontSize(
        ctx,
        nombreDisplay,
        infoW,
        isFeed ? 42 : 50,
        28,
        (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
      );
      ctx.font = `900 ${nameSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.TEXT;
      ctx.fillText(truncateText(ctx, nombreDisplay, infoW), infoX, cardY + 48);

      ctx.font = `700 19px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.MUTED;
      ctx.fillText(truncateText(ctx, metaTop, infoW), infoX, cardY + 48 + nameSize + 8);

      if (isValoracion) {
        const s = item.stats || {};
        const chips = [
          `${s.puntos ?? 0} PTS`,
          `${s.asistencias ?? 0} AS`,
          `${s.rebotes ?? 0} REB`,
          `${s.robos ?? 0} REC`,
        ];
        const chipW = Math.floor((infoW - 24) / 4);
        const chipY = cardY + cardH - 54;
        chips.forEach((txt, cIdx) => {
          const cx = infoX + cIdx * (chipW + 8);
          ctx.fillStyle = PALETTE.BG;
          ctx.fillRect(cx, chipY, chipW, 34);
          ctx.strokeStyle = cIdx === 0 ? PALETTE.FLUOR : PALETTE.GRID;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx, chipY, chipW, 34);
          ctx.font = `800 15px ${FONT_MONO}`;
          ctx.fillStyle = cIdx === 0 ? PALETTE.FLUOR : PALETTE.TEXT;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(txt, cx + chipW / 2, chipY + 17);
        });
      } else {
        ctx.font = `600 18px ${FONT_MONO}`;
        ctx.fillStyle = PALETTE.GOLD;
        ctx.fillText(truncateText(ctx, item.secundario, infoW), infoX, cardY + cardH - 38);
      }
    } else {
      const centerY = cardY + cardH / 2;
      const nameSize = fitFontSize(
        ctx,
        nombreDisplay,
        infoW,
        isFeed ? 28 : 34,
        22,
        (sz) => `800 ${sz}px ${FONT_DISPLAY}`,
      );
      ctx.font = `800 ${nameSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.TEXT;
      ctx.fillText(truncateText(ctx, nombreDisplay, infoW), infoX, centerY - nameSize - 10);

      ctx.font = `700 16px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.MUTED;
      ctx.fillText(truncateText(ctx, metaTop, infoW), infoX, centerY - 4);

      if (isValoracion) {
        const s = item.stats || {};
        const chips = [
          `${s.puntos ?? 0} PTS`,
          `${s.asistencias ?? 0} AS`,
          `${s.rebotes ?? 0} REB`,
          `${s.robos ?? 0} REC`,
        ];
        const chipW = Math.floor((infoW - 24) / 4);
        const chipY = cardY + cardH - 42;
        chips.forEach((txt, cIdx) => {
          const cx = infoX + cIdx * (chipW + 8);
          ctx.fillStyle = PALETTE.BG;
          ctx.fillRect(cx, chipY, chipW, 28);
          ctx.strokeStyle = PALETTE.GRID;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx, chipY, chipW, 28);
          ctx.font = `800 14px ${FONT_MONO}`;
          ctx.fillStyle = cIdx === 0 ? PALETTE.GOLD : PALETTE.TEXT;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(txt, cx + chipW / 2, chipY + 14);
        });
      } else {
        ctx.font = `600 15px ${FONT_MONO}`;
        ctx.fillStyle = PALETTE.FAINT;
        ctx.fillText(truncateText(ctx, item.secundario, infoW), infoX, centerY + 20);

        const ratio = Math.max(0.08, Math.min(1, (Number(item.valor) || 0) / leaderVal));
        ctx.fillStyle = PALETTE.GRID;
        ctx.fillRect(infoX, cardY + cardH - 12, infoW, 4);
        ctx.fillStyle = PALETTE.FLUOR;
        ctx.fillRect(infoX, cardY + cardH - 12, Math.round(infoW * ratio), 4);
      }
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
      "FINALIZÁ PARTIDOS CON ESTADÍSTICAS PARA ELEGIR MVP",
    );
    return;
  }

  let curY = y;
  if (mvpData?.marcador) {
    const bannerH = isFeed ? 56 : 64;
    ctx.fillStyle = PALETTE.SURFACE;
    ctx.fillRect(x, curY, w, bannerH);
    ctx.strokeStyle = PALETTE.GRID;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, curY, w, bannerH);

    ctx.font = `800 ${isFeed ? 20 : 23}px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.FLUOR;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      truncateText(ctx, mvpData.marcador.toUpperCase(), w - 40),
      x + w / 2,
      curY + bannerH / 2,
    );
    curY += bannerH + (isFeed ? 18 : 22);
  }

  const remainingH = Math.max(220, bottomLimit - curY);
  const gap = isFeed ? 18 : 24;
  const count = mvps.length;
  const maxCardH = count === 1 ? Math.min(580, remainingH) : Math.floor((remainingH - gap) / 2);
  const cardH = Math.min(isFeed ? 410 : 560, maxCardH);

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

    ctx.fillStyle = accent;
    ctx.fillRect(x, cardY, w, 8);

    const innerPad = isFeed ? 26 : 32;
    const innerX = x + innerPad;
    const innerW = w - innerPad * 2;

    const pillLabel = `★ ${item.etiquetaSexo || "MVP"}`;
    ctx.font = `800 19px ${FONT_MONO}`;
    const pillW = Math.min(innerW * 0.52, ctx.measureText(pillLabel).width + 32);
    const pillY = cardY + (isFeed ? 24 : 30);
    ctx.fillStyle = accent;
    ctx.fillRect(innerX, pillY, pillW, 36);
    ctx.fillStyle = PALETTE.ON_FLUOR;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, pillLabel, pillW - 16), innerX + pillW / 2, pillY + 18);

    const valBoxW = 186;
    const valBoxH = isFeed ? 84 : 96;
    const valBoxX = x + w - innerPad - valBoxW;
    const valBoxY = cardY + (isFeed ? 22 : 28);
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

    ctx.font = `900 ${isFeed ? 40 : 48}px ${FONT_DISPLAY}`;
    ctx.fillStyle = accent;
    ctx.fillText(valStr, valBoxX + valBoxW / 2, valBoxY + 32);

    const nameAreaW = innerW - valBoxW - 24;
    const nombre = verNombre(item.player?.nombre || "").toUpperCase();
    const nameY = pillY + 48;
    const nameSize = fitFontSize(
      ctx,
      nombre,
      nameAreaW,
      isFeed ? 44 : 52,
      28,
      (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
    );
    ctx.font = `900 ${nameSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.TEXT;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(truncateText(ctx, nombre, nameAreaW), innerX, nameY);

    const dorsal = item.player?.numero != null ? `#${item.player.numero} · ` : "";
    const equipoStr = `${dorsal}${(item.team?.nombre || "SIN EQUIPO").toUpperCase()}`;
    ctx.font = `700 ${isFeed ? 19 : 21}px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.fillText(truncateText(ctx, equipoStr, innerW), innerX, nameY + nameSize + 8);

    const statsH = isFeed ? 106 : 128;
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
      ctx.fillText(m.label, bx + 16, statsY + 12);

      const mSize = fitFontSize(
        ctx,
        m.val,
        colW - 28,
        isFeed ? 34 : 42,
        22,
        (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
      );
      ctx.font = `900 ${mSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = mIdx === 0 ? accent : PALETTE.TEXT;
      ctx.fillText(m.val, bx + 16, statsY + (isFeed ? 38 : 44));

      if (m.sub) {
        ctx.font = `600 13px ${FONT_MONO}`;
        ctx.fillStyle = PALETTE.FAINT;
        ctx.fillText(truncateText(ctx, m.sub, colW - 28), bx + 16, statsY + statsH - 24);
      }
    });
  });
}

function estadoBadgePartido(p) {
  if (p.estado === "en_curso")
    return { label: "EN VIVO", color: PALETTE.FLUOR, bg: "rgba(204,255,0,0.14)" };
  if (p.estado === "finalizado") {
    return p.resultado?.empate
      ? { label: "EMPATE", color: PALETTE.DRAW, bg: "rgba(200,204,212,0.12)" }
      : { label: "FINAL", color: PALETTE.TEXT, bg: PALETTE.BG };
  }
  return { label: "PRÓXIMO", color: PALETTE.FLUOR, bg: "rgba(204,255,0,0.08)" };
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

  const maxVisible = isFeed ? 6 : 7;
  const lista = partidos.slice(0, maxVisible);
  const ocultos = partidos.length - lista.length;
  const noteH = ocultos > 0 ? 38 : 0;
  const gap = lista.length >= 6 ? 12 : isFeed ? 16 : 20;
  const usableH = availH - noteH - gap * Math.max(0, lista.length - 1);
  const maxCardH = isFeed ? 220 : 265;
  const minCardH = 112;
  const cardH = Math.max(minCardH, Math.min(maxCardH, Math.floor(usableH / lista.length)));
  const compact = cardH < 142;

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

    ctx.fillStyle = PALETTE.ELEVATED;
    ctx.fillRect(x, cardY, w, cardH);

    // Gradiente sutil para dar más presencia a cada partido
    const cardGlow = ctx.createLinearGradient(x, cardY, x + w, cardY);
    cardGlow.addColorStop(0, "rgba(56, 189, 248, 0.08)");
    cardGlow.addColorStop(0.5, "rgba(22, 25, 31, 0)");
    cardGlow.addColorStop(1, "rgba(227, 166, 62, 0.08)");
    ctx.fillStyle = cardGlow;
    ctx.fillRect(x, cardY, w, cardH);

    ctx.strokeStyle = isLive ? PALETTE.FLUOR : res.empate ? PALETTE.DRAW : "#323743";
    ctx.lineWidth = isLive ? 3 : 2;
    ctx.strokeRect(x, cardY, w, cardH);

    // Barra lateral más gruesa
    ctx.fillStyle = isLive ? PALETTE.FLUOR : res.empate ? PALETTE.DRAW : PALETTE.FLUOR;
    ctx.fillRect(x, cardY, 8, cardH);

    // Meta superior (solo partido, hora, etapa y lugar — SIN fechas)
    const metaPadX = 28;
    const metaY = cardY + (compact ? 14 : 20);
    const numTxt = `PARTIDO ${String(p.numeroPartido || idx + 1).padStart(2, "0")}`;
    const metaParts = [numTxt, p.hora ? `${p.hora} HS` : "", p.etapa, p.lugar].filter(Boolean);
    const metaStr = metaParts.join(" · ").toUpperCase();

    ctx.font = `800 ${compact ? 15 : 17}px ${FONT_MONO}`;
    const badgeW = Math.max(114, ctx.measureText(badge.label).width + 26);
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

    // Fila central con mayor contraste y tamaño
    const centerY = cardY + (compact ? cardH * 0.64 : cardH * 0.62);
    const centerBoxW = res.jugado ? (compact ? 168 : 204) : compact ? 92 : 108;
    const centerBoxH = compact ? 50 : 66;
    const centerBoxX = x + (w - centerBoxW) / 2;
    const centerBoxY = centerY - centerBoxH / 2;

    if (res.jugado) {
      ctx.fillStyle = PALETTE.BG;
      ctx.fillRect(centerBoxX, centerBoxY, centerBoxW, centerBoxH);
      ctx.strokeStyle = isLive ? PALETTE.FLUOR : res.empate ? PALETTE.DRAW : PALETTE.FLUOR;
      ctx.lineWidth = 2;
      ctx.strokeRect(centerBoxX, centerBoxY, centerBoxW, centerBoxH);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `900 ${compact ? 36 : 44}px ${FONT_DISPLAY}`;
      ctx.fillStyle = isLive ? PALETTE.FLUOR : res.empate ? PALETTE.DRAW : PALETTE.TEXT;
      ctx.fillText(`${res.golesA} - ${res.golesB}`, x + w / 2, centerY + 1);
    } else {
      ctx.fillStyle = PALETTE.FLUOR;
      ctx.fillRect(centerBoxX, centerBoxY, centerBoxW, centerBoxH);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `900 ${compact ? 24 : 28}px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.ON_FLUOR;
      ctx.fillText("VS", x + w / 2, centerY + 1);
    }

    const teamMaxW = centerBoxX - (x + metaPadX) - 24;
    const nameA = (p.equipoA || "EQUIPO A").toUpperCase();
    const nameB = (p.equipoB || "EQUIPO B").toUpperCase();
    const baseSize = compact ? 30 : 40;

    const winA = res.jugado && res.ganadorId === p.equipoAId;
    const winB = res.jugado && res.ganadorId === p.equipoBId;

    const sizeA = fitFontSize(
      ctx,
      nameA,
      teamMaxW,
      baseSize,
      20,
      (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
    );
    ctx.font = `900 ${sizeA}px ${FONT_DISPLAY}`;
    ctx.fillStyle = winA ? PALETTE.FLUOR : res.empate ? PALETTE.DRAW : PALETTE.TEXT;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, nameA, teamMaxW), x + metaPadX, centerY);

    const sizeB = fitFontSize(
      ctx,
      nameB,
      teamMaxW,
      baseSize,
      20,
      (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
    );
    ctx.font = `900 ${sizeB}px ${FONT_DISPLAY}`;
    ctx.fillStyle = winB ? PALETTE.FLUOR : res.empate ? PALETTE.DRAW : PALETTE.TEXT;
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

function drawMatchCruceBody(ctx, x, y, w, bottomLimit, isFeed, { matchCruce }) {
  const availH = Math.max(240, bottomLimit - y);
  if (!matchCruce) {
    drawEmptyPanel(
      ctx,
      x,
      y,
      w,
      Math.min(420, availH),
      "SIN CRUCE SELECCIONADO",
      "ELEGÍ UNA JORNADA CON PARTIDOS",
    );
    return;
  }

  const p = matchCruce;
  const badge = estadoBadgePartido(p);
  const res = p.resultado || {
    jugado: false,
    golesA: 0,
    golesB: 0,
    empate: false,
    ganadorId: null,
  };

  // Barra superior de info del cruce (sin fechas)
  const metaH = isFeed ? 60 : 72;
  ctx.fillStyle = PALETTE.SURFACE;
  ctx.fillRect(x, y, w, metaH);
  ctx.strokeStyle = PALETTE.GRID;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, metaH);

  const infoParts = [
    `PARTIDO ${String(p.numeroPartido || 1).padStart(2, "0")}`,
    p.hora ? `${p.hora} HS` : "",
    p.etapa,
    p.lugar,
  ].filter(Boolean);

  ctx.font = `800 ${isFeed ? 18 : 20}px ${FONT_MONO}`;
  const badgeW = Math.max(126, ctx.measureText(badge.label).width + 30);
  const badgeH = metaH - 22;
  const badgeX = x + w - 16 - badgeW;
  const badgeY = y + 11;
  ctx.fillStyle = badge.bg;
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
  ctx.strokeStyle = badge.color;
  ctx.lineWidth = 2;
  ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);
  ctx.fillStyle = badge.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(badge.label, badgeX + badgeW / 2, badgeY + badgeH / 2);

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.TEXT;
  ctx.fillText(
    truncateText(ctx, infoParts.join(" · ").toUpperCase(), w - badgeW - 56),
    x + 24,
    y + metaH / 2,
  );

  // Bloques Equipo A / VS o Marcador / Equipo B
  const bodyTop = y + metaH + (isFeed ? 22 : 30);
  const bodyH = bottomLimit - bodyTop;
  const centerH = isFeed ? 96 : 118;
  const gap = isFeed ? 18 : 24;
  const teamCardH = Math.min(isFeed ? 260 : 380, Math.floor((bodyH - centerH - gap * 2) / 2));

  const drawTeamPanel = (teamNameStr, teamTag, accentColor, scoreVal, isWinner, topY) => {
    ctx.fillStyle = PALETTE.ELEVATED;
    ctx.fillRect(x, topY, w, teamCardH);
    ctx.strokeStyle = isWinner ? PALETTE.FLUOR : PALETTE.GRID;
    ctx.lineWidth = isWinner ? 3 : 2;
    ctx.strokeRect(x, topY, w, teamCardH);

    ctx.fillStyle = accentColor;
    ctx.fillRect(x, topY, 12, teamCardH);

    const innerX = x + 38;
    const innerW = w - (res.jugado ? 240 : 72);

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `800 18px ${FONT_MONO}`;
    ctx.fillStyle = accentColor;
    ctx.fillText(teamTag, innerX, topY + (isFeed ? 24 : 32));

    const upperName = (teamNameStr || "").toUpperCase();
    const nameSize = fitFontSize(
      ctx,
      upperName,
      innerW,
      isFeed ? 62 : 76,
      32,
      (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
    );
    ctx.font = `900 ${nameSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = isWinner ? PALETTE.FLUOR : res.empate ? PALETTE.DRAW : PALETTE.TEXT;
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, upperName, innerW), innerX, topY + teamCardH * 0.58);

    if (res.jugado) {
      ctx.font = `900 ${isFeed ? 92 : 112}px ${FONT_DISPLAY}`;
      ctx.fillStyle = isWinner ? PALETTE.FLUOR : res.empate ? PALETTE.DRAW : PALETTE.TEXT;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(String(scoreVal), x + w - 34, topY + teamCardH / 2);
    }
  };

  drawTeamPanel(
    p.equipoA,
    "LOCAL // EQUIPO A",
    PALETTE.TEAM_A,
    res.golesA,
    res.jugado && res.ganadorId === p.equipoAId,
    bodyTop,
  );

  const centerY = bodyTop + teamCardH + gap;
  const centerText = res.jugado ? `${res.golesA} — ${res.golesB}` : "VS";
  const boxW = res.jugado ? 280 : 180;
  const boxX = x + (w - boxW) / 2;

  ctx.fillStyle = PALETTE.GRID;
  ctx.fillRect(x, centerY + centerH / 2 - 1, w, 2);

  ctx.fillStyle = res.jugado ? PALETTE.BG : PALETTE.FLUOR;
  ctx.fillRect(boxX, centerY, boxW, centerH);
  if (res.jugado) {
    ctx.strokeStyle = res.empate ? PALETTE.DRAW : PALETTE.FLUOR;
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, centerY, boxW, centerH);
  }
  ctx.font = `900 ${res.jugado ? 52 : 44}px ${FONT_DISPLAY}`;
  ctx.fillStyle = res.jugado ? (res.empate ? PALETTE.DRAW : PALETTE.FLUOR) : PALETTE.ON_FLUOR;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(centerText, x + w / 2, centerY + centerH / 2 + 2);

  drawTeamPanel(
    p.equipoB,
    "VISITANTE // EQUIPO B",
    PALETTE.TEAM_B,
    res.golesB,
    res.jugado && res.ganadorId === p.equipoBId,
    centerY + centerH + gap,
  );
}

function drawEnVivoBody(ctx, x, y, w, bottomLimit, isFeed, { enVivoData }) {
  const availH = Math.max(240, bottomLimit - y);
  if (!enVivoData?.match) {
    drawEmptyPanel(
      ctx,
      x,
      y,
      w,
      Math.min(420, availH),
      "SIN PARTIDOS EN CURSO",
      "CUANDO INICIES UN PARTIDO EN PLANILLA APARECE ACÁ",
    );
    return;
  }

  // 1) Cinta superior de transmisión (● EN VIVO + período + sede/hora)
  const liveBarH = isFeed ? 56 : 64;
  ctx.fillStyle = PALETTE.ELEVATED;
  ctx.fillRect(x, y, w, liveBarH);
  ctx.strokeStyle = PALETTE.DANGER;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, liveBarH);

  const pillW = isFeed ? 174 : 190;
  ctx.fillStyle = PALETTE.DANGER;
  ctx.fillRect(x, y, pillW, liveBarH);

  // Halo + punto vivo
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  ctx.beginPath();
  ctx.arc(x + 28, y + liveBarH / 2, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(x + 28, y + liveBarH / 2, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `900 ${isFeed ? 18 : 20}px ${FONT_MONO}`;
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("EN VIVO", x + 48, y + liveBarH / 2 + 1);

  const liveInfo = [
    enVivoData.periodoTexto,
    enVivoData.etapa,
    enVivoData.hora ? `${enVivoData.hora} HS` : "",
    enVivoData.lugar,
  ]
    .filter(Boolean)
    .join(" · ")
    .toUpperCase();

  ctx.font = `800 ${isFeed ? 17 : 19}px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.TEXT;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    truncateText(ctx, liveInfo || "MINUTO A MINUTO", w - pillW - 36),
    x + pillW + 20,
    y + liveBarH / 2 + 1,
  );

  // 2) Arena central protagonista del enfrentamiento
  const destacados = (enVivoData.destacados || []).slice(0, 3);
  const hasDestacados = destacados.length > 0;
  const destTotalH = hasDestacados ? (isFeed ? 154 : 188) : 0;
  const destGap = hasDestacados ? (isFeed ? 18 : 24) : 0;
  const arenaY = y + liveBarH + (isFeed ? 16 : 22);
  const arenaH = Math.max(360, bottomLimit - arenaY - destTotalH - destGap);

  ctx.save();
  ctx.fillStyle = PALETTE.SURFACE;
  ctx.fillRect(x, arenaY, w, arenaH);

  // Resplandores opuestos Equipo A (cian) y Equipo B (dorado) + luz central flúor
  const glowA = ctx.createRadialGradient(x + 90, arenaY + 90, 20, x + 90, arenaY + 90, w * 0.72);
  glowA.addColorStop(0, "rgba(56, 189, 248, 0.16)");
  glowA.addColorStop(1, "rgba(17, 19, 23, 0)");
  ctx.fillStyle = glowA;
  ctx.fillRect(x, arenaY, w, arenaH);

  const glowB = ctx.createRadialGradient(
    x + w - 90,
    arenaY + arenaH - 90,
    20,
    x + w - 90,
    arenaY + arenaH - 90,
    w * 0.72,
  );
  glowB.addColorStop(0, "rgba(227, 166, 62, 0.16)");
  glowB.addColorStop(1, "rgba(17, 19, 23, 0)");
  ctx.fillStyle = glowB;
  ctx.fillRect(x, arenaY, w, arenaH);

  // Marca de agua diagonal de estadio "LIVE"
  ctx.beginPath();
  ctx.rect(x, arenaY, w, arenaH);
  ctx.clip();
  ctx.save();
  ctx.translate(x + w / 2, arenaY + arenaH / 2);
  ctx.rotate(-0.14);
  ctx.font = `900 ${isFeed ? 220 : 280}px ${FONT_DISPLAY}`;
  ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("LIVE", 0, 0);
  ctx.restore();
  ctx.restore();

  ctx.strokeStyle = PALETTE.FLUOR;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, arenaY, w, arenaH);

  // Esquinas interiores de estadio
  drawCornerBrackets(ctx, x + 16, arenaY + 16, w - 32, arenaH - 32, 18, PALETTE.GRID);

  const scoreA = Number(enVivoData.scoreA) || 0;
  const scoreB = Number(enVivoData.scoreB) || 0;
  const leadA = scoreA > scoreB;
  const leadB = scoreB > scoreA;
  const empate = scoreA === scoreB;

  const clashH = isFeed ? 78 : 94;
  const teamZoneH = Math.floor((arenaH - clashH) / 2);

  const drawArenaTeam = (teamNameStr, tagStr, accentColor, scoreVal, isLead, topY, alignBottom) => {
    const padInner = 34;
    const barW = 14;
    ctx.fillStyle = accentColor;
    ctx.fillRect(x, topY, barW, teamZoneH);

    // Resalte sutil de quien va arriba en el marcador
    if (isLead) {
      const leadGrad = ctx.createLinearGradient(x, topY, x + w, topY);
      leadGrad.addColorStop(0, "rgba(204, 255, 0, 0.08)");
      leadGrad.addColorStop(1, "rgba(204, 255, 0, 0)");
      ctx.fillStyle = leadGrad;
      ctx.fillRect(x + barW, topY, w - barW, teamZoneH);
    }

    const scoreColW = 220;
    const nameX = x + padInner + 8;
    const nameMaxW = w - padInner - scoreColW - 36;
    const upper = (teamNameStr || "").toUpperCase();

    const tagY = alignBottom ? topY + 26 : topY + 30;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `800 ${isFeed ? 16 : 18}px ${FONT_MONO}`;
    ctx.fillStyle = accentColor;
    ctx.fillText(tagStr, nameX, tagY);

    if (isLead) {
      const tagW = ctx.measureText(tagStr).width;
      ctx.fillStyle = PALETTE.FLUOR;
      ctx.fillRect(nameX + tagW + 16, tagY - 2, 118, 24);
      ctx.font = `900 13px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.ON_FLUOR;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ARRIBA", nameX + tagW + 16 + 59, tagY + 10);
    }

    const nameSize = fitFontSize(
      ctx,
      upper,
      nameMaxW,
      isFeed ? 64 : 78,
      30,
      (s) => `900 ${s}px ${FONT_DISPLAY}`,
    );
    ctx.font = `900 ${nameSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = isLead ? PALETTE.FLUOR : empate ? PALETTE.DRAW : PALETTE.TEXT;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, upper, nameMaxW), nameX, topY + teamZoneH * 0.58);

    // Marcador enorme a la derecha
    const scoreSize = isFeed ? 128 : 162;
    ctx.font = `900 ${scoreSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = isLead ? PALETTE.FLUOR : empate ? PALETTE.DRAW : PALETTE.TEXT;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(String(scoreVal), x + w - 34, topY + teamZoneH * 0.54);
  };

  drawArenaTeam(
    enVivoData.equipoA,
    "LOCAL // EQUIPO A",
    PALETTE.TEAM_A,
    scoreA,
    leadA,
    arenaY,
    false,
  );

  // Separador central uniforme en verde flúor + emblema VS / EMPATE
  const clashY = arenaY + teamZoneH;
  const totalPts = scoreA + scoreB;
  const barX = x + 28;
  const barW = w - 56;
  const barY = clashY + clashH / 2 - 4;

  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(barX, barY, barW, 8);

  const centerBadgeText = empate && totalPts > 0 ? "EMPATE" : "VS";
  const centerBadgeW = centerBadgeText === "EMPATE" ? 176 : 124;
  const centerBadgeH = isFeed ? 54 : 62;
  const centerBadgeX = x + (w - centerBadgeW) / 2;
  const centerBadgeY = clashY + (clashH - centerBadgeH) / 2;

  ctx.fillStyle = centerBadgeText === "EMPATE" ? PALETTE.DRAW : PALETTE.FLUOR;
  ctx.fillRect(centerBadgeX, centerBadgeY, centerBadgeW, centerBadgeH);
  ctx.strokeStyle = PALETTE.BG;
  ctx.lineWidth = 4;
  ctx.strokeRect(centerBadgeX, centerBadgeY, centerBadgeW, centerBadgeH);

  ctx.font = `900 ${centerBadgeText === "EMPATE" ? 24 : 30}px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ON_FLUOR;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(centerBadgeText, x + w / 2, clashY + clashH / 2 + 1);

  drawArenaTeam(
    enVivoData.equipoB,
    "VISITANTE // EQUIPO B",
    PALETTE.TEAM_B,
    scoreB,
    leadB,
    clashY + clashH,
    true,
  );

  // 3) Franja compacta de goleadores parciales (3 columnas horizontales)
  if (!hasDestacados) return;
  const destTop = arenaY + arenaH + destGap;

  ctx.font = `800 16px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("FIGURAS EN CANCHA", x, destTop);

  const cardsY = destTop + 28;
  const cardsH = bottomLimit - cardsY;
  const colGap = 12;
  const colW = (w - colGap * (destacados.length - 1)) / destacados.length;

  destacados.forEach((d, idx) => {
    const cx = x + idx * (colW + colGap);
    ctx.fillStyle = PALETTE.SURFACE;
    ctx.fillRect(cx, cardsY, colW, cardsH);
    ctx.strokeStyle = idx === 0 ? PALETTE.GOLD : PALETTE.GRID;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cardsY, colW, cardsH);

    const nombre = verNombre(d.player?.nombre || "").toUpperCase();
    const equipo = (d.team?.nombre || "").toUpperCase();

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `900 ${isFeed ? 22 : 25}px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.TEXT;
    ctx.fillText(truncateText(ctx, nombre, colW - 84), cx + 16, cardsY + 14);

    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.fillText(truncateText(ctx, equipo, colW - 84), cx + 16, cardsY + (isFeed ? 44 : 48));

    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.FAINT;
    ctx.fillText(
      truncateText(
        ctx,
        `${d.detalle.asistencias} AS · ${d.detalle.rebotes} REB · VAL ${d.detalle.valoracion > 0 ? `+${d.detalle.valoracion}` : d.detalle.valoracion}`,
        colW - 32,
      ),
      cx + 16,
      cardsY + cardsH - 28,
    );

    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.font = `900 ${isFeed ? 36 : 44}px ${FONT_DISPLAY}`;
    ctx.fillStyle = idx === 0 ? PALETTE.FLUOR : PALETTE.TEXT;
    ctx.fillText(String(d.detalle.puntos), cx + colW - 16, cardsY + 12);

    ctx.font = `800 12px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.fillText("PTS", cx + colW - 16, cardsY + (isFeed ? 52 : 60));
  });
}

function drawPromoBody(ctx, x, y, w, bottomLimit, isFeed, { promoFeatures = [], qrUrl }) {
  const features = promoFeatures.slice(0, 6);
  const qrBlockH = isFeed ? 216 : 290;
  const qrGap = isFeed ? 20 : 30;
  const listAvailH = Math.max(200, bottomLimit - y - qrBlockH - qrGap);

  if (features.length === 0) {
    drawEmptyPanel(
      ctx,
      x,
      y,
      w,
      listAvailH,
      "SELECCIONÁ FUNCIONALIDADES",
      "MARCÁ AL MENOS UNA OPCIÓN EN EL PANEL PARA MOSTRARLA ACÁ",
    );
  } else if (isFeed && features.length >= 5) {
    // Grilla de 2 columnas x 3 filas para Feed con 5 o 6 funcionalidades (sin pisarse)
    const gap = 14;
    const rows = Math.ceil(features.length / 2);
    const cardH = Math.min(230, Math.floor((listAvailH - gap * (rows - 1)) / rows));
    const colW = (w - gap) / 2;

    features.forEach((f, idx) => {
      const row = Math.floor(idx / 2);
      const col = idx % 2;
      const isSingleLast = features.length % 2 === 1 && idx === features.length - 1;
      const cx = isSingleLast ? x : x + col * (colW + gap);
      const cw = isSingleLast ? w : colW;
      const cy = y + row * (cardH + gap);

      ctx.fillStyle = PALETTE.SURFACE;
      ctx.fillRect(cx, cy, cw, cardH);
      ctx.strokeStyle = idx === 0 ? PALETTE.FLUOR : PALETTE.GRID;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx, cy, cw, cardH);

      const badgeW = 56;
      ctx.fillStyle = idx === 0 ? PALETTE.FLUOR : PALETTE.ELEVATED;
      ctx.fillRect(cx, cy, badgeW, cardH);
      ctx.font = `900 20px ${FONT_MONO}`;
      ctx.fillStyle = idx === 0 ? PALETTE.ON_FLUOR : PALETTE.FLUOR;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1).padStart(2, "0"), cx + badgeW / 2, cy + cardH / 2);

      const tx = cx + badgeW + 18;
      const tw = cw - badgeW - 32;
      const titleSize = fitFontSize(
        ctx,
        f.titulo,
        tw,
        24,
        18,
        (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
      );
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.TEXT;
      const titleY = cy + (cardH >= 195 ? 24 : 18);
      ctx.fillText(truncateText(ctx, f.titulo, tw), tx, titleY);

      ctx.font = `600 15px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.MUTED;
      const lines = wrapTextLines(ctx, f.detalle.toUpperCase(), tw, 2);
      const descStartY = titleY + titleSize + 10;
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, tx, descStartY + lIdx * 21);
      });
    });
  } else {
    const gap = isFeed ? 12 : 16;
    const cardH = Math.min(
      isFeed ? 150 : 148,
      Math.floor((listAvailH - gap * (features.length - 1)) / features.length),
    );
    const compact = cardH < 102;

    features.forEach((f, idx) => {
      const cy = y + idx * (cardH + gap);
      ctx.fillStyle = PALETTE.SURFACE;
      ctx.fillRect(x, cy, w, cardH);
      ctx.strokeStyle = idx === 0 ? PALETTE.FLUOR : PALETTE.GRID;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, cy, w, cardH);

      const badgeW = 72;
      ctx.fillStyle = idx === 0 ? PALETTE.FLUOR : PALETTE.ELEVATED;
      ctx.fillRect(x, cy, badgeW, cardH);
      ctx.font = `900 24px ${FONT_MONO}`;
      ctx.fillStyle = idx === 0 ? PALETTE.ON_FLUOR : PALETTE.FLUOR;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1).padStart(2, "0"), x + badgeW / 2, cy + cardH / 2);

      const tx = x + badgeW + 24;
      const tw = w - badgeW - 44;
      ctx.textAlign = "left";
      ctx.textBaseline = compact ? "middle" : "top";
      ctx.font = `900 ${compact ? 24 : 28}px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.TEXT;
      ctx.fillText(
        truncateText(ctx, f.titulo, tw),
        tx,
        compact ? cy + cardH * 0.36 : cy + (cardH < 120 ? 18 : 26),
      );

      ctx.font = `600 ${compact ? 15 : 18}px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.MUTED;
      ctx.textBaseline = compact ? "middle" : "top";
      ctx.fillText(
        truncateText(ctx, f.detalle.toUpperCase(), tw),
        tx,
        compact ? cy + cardH * 0.72 : cy + (cardH < 120 ? 54 : 66),
      );
    });
  }

  // Bloque QR protagonista directo a la pantalla de inicio (siempre visible en 9:16 y 4:5)
  const qrY = bottomLimit - qrBlockH;
  ctx.fillStyle = PALETTE.ELEVATED;
  ctx.fillRect(x, qrY, w, qrBlockH);
  ctx.strokeStyle = PALETTE.FLUOR;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, qrY, w, qrBlockH);

  const qrPad = isFeed ? 20 : 26;
  const qrSize = qrBlockH - qrPad * 2;
  drawQrMatrix(ctx, qrUrl, x + qrPad, qrY + qrPad, qrSize);

  const infoX = x + qrPad + qrSize + 28;
  const infoW = w - (qrSize + qrPad * 2 + 44);

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `800 18px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillText("ESCANEÁ EL CÓDIGO QR", infoX, qrY + (isFeed ? 28 : 38));

  ctx.font = `900 ${isFeed ? 38 : 44}px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.TEXT;
  ctx.fillText("ENTRÁ A LA APP", infoX, qrY + (isFeed ? 58 : 70));

  ctx.font = `600 ${isFeed ? 17 : 19}px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.MUTED;
  ctx.fillText(
    truncateText(ctx, "DIRECTO A LA PANTALLA DE INICIO", infoW),
    infoX,
    qrY + (isFeed ? 112 : 132),
  );

  const urlTagY = qrY + qrBlockH - (isFeed ? 58 : 70);
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(infoX, urlTagY, Math.min(infoW, 430), 40);
  ctx.font = `800 18px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ON_FLUOR;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const hostTxt = qrUrl.replace(/^https?:\/\//i, "").toUpperCase();
  ctx.fillText(
    truncateText(ctx, hostTxt, Math.min(infoW, 430) - 20),
    infoX + Math.min(infoW, 430) / 2,
    urlTagY + 20,
  );
}

function drawCrosshair(ctx, cx, cy, arm = 9, color = PALETTE.FAINT) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();
  ctx.restore();
}

const SHORT_PILL_LABELS = {
  en_vivo: "EN VIVO",
  estadisticas: "ESTADÍSTICAS",
  mvp: "MVP",
  posiciones: "POSICIONES",
  copa: "COPA",
  equipos: "EQUIPOS",
};

function drawPromoIdentidadPoster(ctx, w, h, isFeed, { textos, promoFeatures = [], qrUrl }) {
  const padX = 76;
  const contentW = w - padX * 2;

  // Fondo asfalto + grilla arquitectónica + cruces técnicas
  drawBackground(ctx, w, h);

  // Resplandores adicionales centrados en wordmark y cesto
  const topGlow = ctx.createRadialGradient(w / 2, h * 0.28, 10, w / 2, h * 0.28, w * 0.65);
  topGlow.addColorStop(0, "rgba(204, 255, 0, 0.1)");
  topGlow.addColorStop(1, "rgba(11, 12, 14, 0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, w, h);

  const basketCenterY = isFeed ? h * 0.52 : h * 0.5;
  const goldGlow = ctx.createRadialGradient(
    w / 2,
    basketCenterY,
    10,
    w / 2,
    basketCenterY,
    w * 0.48,
  );
  goldGlow.addColorStop(0, "rgba(227, 166, 62, 0.1)");
  goldGlow.addColorStop(1, "rgba(11, 12, 14, 0)");
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, w, h);

  [
    [54, 62],
    [w - 54, 62],
    [54, h * 0.45],
    [w - 54, h * 0.45],
    [54, h - 54],
    [w - 54, h - 54],
    [w / 2, h - 54],
  ].forEach(([cx, cy]) => drawCrosshair(ctx, cx, cy, 10, PALETTE.FAINT));

  // Cabecera técnica minimalista
  const headerY = isFeed ? 56 : 74;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.TEXT;
  const brandTxt = "ESTADISTIK // KORFBALL";
  ctx.fillText(brandTxt, padX, headerY);
  const brandW = ctx.measureText(brandTxt).width;
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillRect(padX + brandW + 14, headerY - 6, 12, 12);

  const etiq = String(textos?.etiqueta || "LIVE // TELEMETRY")
    .trim()
    .toUpperCase();
  ctx.textAlign = "right";
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.MUTED;
  ctx.fillText(truncateText(ctx, etiq, contentW * 0.45), w - padX, headerY);

  // Bloque QR inferior fijo para calcular el área disponible
  const qrBoxH = isFeed ? 196 : 236;
  const qrBoxY = h - (isFeed ? 88 : 108) - qrBoxH;

  // Plano técnico de cancha + cesto de korfball en wireframe dorado detrás del wordmark/tagline
  const rimX = w / 2;
  const rimY = isFeed ? 520 : 790;
  const rimRx = isFeed ? 76 : 92;
  const rimRy = isFeed ? 24 : 28;
  const basketH = isFeed ? 68 : 82;

  ctx.save();
  // Círculos de cancha de fondo
  ctx.strokeStyle = "rgba(227, 166, 62, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(rimX, rimY + basketH * 0.6, isFeed ? 190 : 250, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(227, 166, 62, 0.09)";
  ctx.beginPath();
  ctx.arc(rimX, rimY + basketH * 0.6, isFeed ? 280 : 360, 0, Math.PI * 2);
  ctx.stroke();

  // Líneas de zona sutiles
  ctx.beginPath();
  ctx.moveTo(padX, rimY + basketH * 0.6);
  ctx.lineTo(w - padX, rimY + basketH * 0.6);
  ctx.stroke();

  // Poste vertical doble en wireframe dorado hasta el bloque QR
  const poleTopY = rimY + basketH - 4;
  const poleBotY = qrBoxY - 8;
  const poleHalf = 10;
  ctx.strokeStyle = "rgba(227, 166, 62, 0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rimX - poleHalf, poleTopY);
  ctx.lineTo(rimX - poleHalf, poleBotY);
  ctx.moveTo(rimX + poleHalf, poleTopY);
  ctx.lineTo(rimX + poleHalf, poleBotY);
  ctx.stroke();

  // Brillo interior del poste
  ctx.strokeStyle = "rgba(227, 166, 62, 0.2)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(rimX, poleTopY);
  ctx.lineTo(rimX, poleBotY);
  ctx.stroke();

  // Base de encastre del cesto
  ctx.strokeStyle = PALETTE.GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(rimX, poleTopY, 22, 9, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Cesto cilíndrico en wireframe (5 anillos elípticos + laterales)
  for (let i = 0; i < 5; i += 1) {
    const ryPos = rimY + (basketH / 4) * i;
    ctx.strokeStyle = i === 0 || i === 4 ? PALETTE.GOLD : "rgba(227, 166, 62, 0.72)";
    ctx.lineWidth = i === 0 ? 2.5 : 1.75;
    ctx.beginPath();
    ctx.ellipse(rimX, ryPos, rimRx, rimRy, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(227, 166, 62, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rimX - rimRx, rimY);
  ctx.lineTo(rimX - rimRx, rimY + basketH);
  ctx.moveTo(rimX + rimRx, rimY);
  ctx.lineTo(rimX + rimRx, rimY + basketH);
  ctx.stroke();
  ctx.restore();

  // Wordmark cinético gigante con ecos en contorno flúor
  const wordmark = String(textos?.titulo || "ESTADISTIK")
    .trim()
    .toUpperCase();
  const wordSize = fitFontSize(
    ctx,
    wordmark,
    contentW,
    isFeed ? 156 : 186,
    72,
    (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
  );
  const wordY = isFeed ? 275 : 405;
  const echoStep = isFeed ? 24 : 30;
  const echoes = [
    { dy: -echoStep * 3, alpha: 0.14 },
    { dy: -echoStep * 2, alpha: 0.26 },
    { dy: -echoStep * 1, alpha: 0.44 },
    { dy: echoStep * 1, alpha: 0.44 },
    { dy: echoStep * 2, alpha: 0.26 },
    { dy: echoStep * 3, alpha: 0.14 },
  ];

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${wordSize}px ${FONT_DISPLAY}`;

  echoes.forEach(({ dy, alpha }) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = PALETTE.FLUOR;
    ctx.lineWidth = 2;
    ctx.strokeText(wordmark, w / 2, wordY + dy);
    ctx.restore();
  });

  // Fondo sutil tras el wordmark sólido para máxima lectura
  ctx.fillStyle = PALETTE.TEXT;
  ctx.fillText(wordmark, w / 2, wordY);

  // Tagline principal bicolor (primera frase en dorado + resto en blanco)
  const tagline = String(textos?.subtitulo || "DATOS EN VIVO. CADA PARTIDO. CADA JUGADA.")
    .trim()
    .toUpperCase();
  const dotIdx = tagline.indexOf(".");
  const firstPart = dotIdx !== -1 ? tagline.slice(0, dotIdx + 1) : "";
  const restPart = dotIdx !== -1 ? tagline.slice(dotIdx + 1).trim() : tagline;

  const tagY = isFeed ? qrBoxY - 126 : qrBoxY - 178;
  const tagSize = fitFontSize(
    ctx,
    tagline,
    contentW,
    isFeed ? 34 : 40,
    20,
    (sz) => `900 ${sz}px ${FONT_DISPLAY}`,
  );
  ctx.font = `900 ${tagSize}px ${FONT_DISPLAY}`;
  ctx.textBaseline = "middle";

  if (firstPart && restPart) {
    const gapTxt = " ";
    const wFirst = ctx.measureText(firstPart).width;
    const wGap = ctx.measureText(gapTxt).width;
    const wRest = ctx.measureText(restPart).width;
    const startX = w / 2 - (wFirst + wGap + wRest) / 2;

    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.GOLD;
    ctx.fillText(firstPart, startX, tagY);
    ctx.fillStyle = PALETTE.TEXT;
    ctx.fillText(restPart, startX + wFirst + wGap, tagY);
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.TEXT;
    ctx.fillText(truncateText(ctx, tagline, contentW), w / 2, tagY);
  }

  // 3 píldoras minimalistas de telemetría
  const pillSource =
    promoFeatures.length > 0
      ? promoFeatures.slice(0, 3).map((f) => SHORT_PILL_LABELS[f.id] || f.titulo)
      : ["EN VIVO", "ESTADÍSTICAS", "MVP"];
  const pillsY = tagY + (isFeed ? 52 : 66);
  const pillH = isFeed ? 44 : 50;
  const pillGap = 14;
  ctx.font = `700 ${isFeed ? 17 : 19}px ${FONT_MONO}`;
  const pillObjs = pillSource.map((label, idx) => {
    const padPill = idx === 0 ? 52 : 40;
    const pw = Math.min(contentW * 0.4, ctx.measureText(label).width + padPill);
    return { label, pw, hasDot: idx === 0 };
  });
  const totalPillsW =
    pillObjs.reduce((acc, p) => acc + p.pw, 0) + pillGap * Math.max(0, pillObjs.length - 1);
  let curPillX = w / 2 - totalPillsW / 2;

  pillObjs.forEach((p) => {
    ctx.fillStyle = "rgba(17, 19, 23, 0.92)";
    ctx.fillRect(curPillX, pillsY - pillH / 2, p.pw, pillH);
    ctx.strokeStyle = p.hasDot ? PALETTE.FLUOR : PALETTE.GRID;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(curPillX, pillsY - pillH / 2, p.pw, pillH);

    if (p.hasDot) {
      ctx.fillStyle = PALETTE.FLUOR;
      ctx.fillRect(curPillX + 16, pillsY - 5, 10, 10);
      ctx.fillStyle = PALETTE.TEXT;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(p.label, curPillX + 36, pillsY + 1);
    } else {
      ctx.fillStyle = PALETTE.TEXT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.label, curPillX + p.pw / 2, pillsY + 1);
    }
    curPillX += p.pw + pillGap;
  });

  // Tarjeta inferior con QR y borde flúor
  ctx.fillStyle = PALETTE.SURFACE;
  ctx.fillRect(padX, qrBoxY, contentW, qrBoxH);
  ctx.strokeStyle = PALETTE.FLUOR;
  ctx.lineWidth = 3;
  ctx.strokeRect(padX, qrBoxY, contentW, qrBoxH);

  const qrPad = isFeed ? 22 : 28;
  const qrSize = qrBoxH - qrPad * 2;
  drawQrMatrix(ctx, qrUrl, padX + qrPad, qrBoxY + qrPad, qrSize);

  const infoX = padX + qrPad + qrSize + 28;
  const infoW = contentW - (qrSize + qrPad * 2 + 44);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  ctx.font = `900 ${isFeed ? 34 : 40}px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.TEXT;
  ctx.fillText(truncateText(ctx, "ESCANEÁ Y ENTRÁ A LA APP", infoW), infoX, qrBoxY + qrBoxH * 0.38);

  const hostTxt = qrUrl.replace(/^https?:\/\//i, "").toUpperCase();
  ctx.font = `800 ${isFeed ? 21 : 24}px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.fillText(truncateText(ctx, hostTxt, infoW), infoX, qrBoxY + qrBoxH * 0.65);

  // Pie discreto debajo de la tarjeta QR
  const pie = String(textos?.pie || "")
    .trim()
    .toUpperCase();
  if (pie) {
    ctx.font = `700 17px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.MUTED;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(truncateText(ctx, pie, contentW - 140), padX, qrBoxY + qrBoxH + 20);
  }
  ctx.font = `800 17px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.FLUOR;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("ESTADISTIK", w - padX, qrBoxY + qrBoxH + 20);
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
  const qrUrl = config.qrUrl || urlPublicaApp() || APP_PUBLIC_URL;

  if (config.tipo === "promo_identidad") {
    drawPromoIdentidadPoster(ctx, w, h, isFeed, { ...config, qrUrl });
    return;
  }

  drawBackground(ctx, w, h);
  const bodyTop = drawHeader(ctx, w, padX, isFeed, config.textos);
  let bodyBottom = drawFooter(ctx, w, h, padX, isFeed, config.textos);

  // En 9:16 todas las plantillas llevan QR abajo; en Promo App va siempre en ambos formatos
  if (config.tipo !== "promo" && !isFeed) {
    const qrSub =
      config.tipo === "en_vivo"
        ? "SEGUÍ EL MINUTO A MINUTO"
        : config.tipo === "mvp"
          ? "MIRÁ TODAS LAS ESTADÍSTICAS"
          : "SEGUÍ LA LIGA EN ESTADISTIK";
    bodyBottom = drawQrStrip(
      ctx,
      padX,
      bodyBottom,
      contentW,
      qrUrl,
      "ESCANEÁ PARA ABRIR LA APP",
      qrSub,
    );
  }

  if (config.tipo === "mvp") {
    drawMvpBody(ctx, padX, bodyTop, contentW, bodyBottom, isFeed, config);
  } else if (config.tipo === "matchday") {
    drawMatchdayBody(ctx, padX, bodyTop, contentW, bodyBottom, isFeed, config);
  } else if (config.tipo === "matchday_cruce") {
    drawMatchCruceBody(ctx, padX, bodyTop, contentW, bodyBottom, isFeed, config);
  } else if (config.tipo === "en_vivo") {
    drawEnVivoBody(ctx, padX, bodyTop, contentW, bodyBottom, isFeed, config);
  } else if (config.tipo === "promo") {
    drawPromoBody(ctx, padX, bodyTop, contentW, bodyBottom, isFeed, { ...config, qrUrl });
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
  try {
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
  } finally {
    if (a.parentNode) a.parentNode.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return blob;
}
