import { useMemo, useState } from "react";
import {
  ACCENT_TEXT,
  FAINT,
  FLUOR,
  INK,
  LINE,
  LINE_SOFT,
  MUTED,
  ON_FLUOR,
  SEXO,
  SURFACE,
  TEXT,
} from "../lib/constants";
import { verNombre } from "../lib/formatters";

// Proyección trapezoidal 2.5D de cancha oficial 40x20m sobre viewBox 1000x440
function project(x, y, z = 0) {
  const t = y / 20;
  const leftX = 115 - t * 65;
  const rightX = 885 + t * 65;
  const sx = leftX + (x / 40) * (rightX - leftX);
  const syBase = 122 + t * 258;
  const zScale = 23.5 + t * 3.5;
  const sy = syBase - z * zScale;
  return { x: Number(sx.toFixed(2)), y: Number(sy.toFixed(2)) };
}

function pathFromMeters(points, close = false) {
  if (!points.length) return "";
  const d = points
    .map((pt, idx) => {
      const p = project(pt[0], pt[1], pt[2] || 0);
      return `${idx === 0 ? "M" : "L"}${p.x},${p.y}`;
    })
    .join(" ");
  return close ? `${d} Z` : d;
}

function circlePoints(cx, cy, r, steps = 48) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function pillPoints(xLeftCenter, xRightCenter, cy, r, halfSteps = 24) {
  const pts = [];
  for (let i = 0; i <= halfSteps; i++) {
    const a = Math.PI / 2 + (i / halfSteps) * Math.PI;
    pts.push([xLeftCenter + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  for (let i = 0; i <= halfSteps; i++) {
    const a = -Math.PI / 2 + (i / halfSteps) * Math.PI;
    pts.push([xRightCenter + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

const SLOT_LAYOUT = [
  { key: "atq_m1", zone: "ataque", sexo: "varon", left: "21%", top: "28%" },
  { key: "atq_m2", zone: "ataque", sexo: "varon", left: "40%", top: "28%" },
  { key: "atq_f1", zone: "ataque", sexo: "mujer", left: "17%", top: "73%" },
  { key: "atq_f2", zone: "ataque", sexo: "mujer", left: "40%", top: "73%" },
  { key: "def_m1", zone: "defensa", sexo: "varon", left: "60%", top: "28%" },
  { key: "def_m2", zone: "defensa", sexo: "varon", left: "79%", top: "28%" },
  { key: "def_f1", zone: "defensa", sexo: "mujer", left: "60%", top: "73%" },
  { key: "def_f2", zone: "defensa", sexo: "mujer", left: "83%", top: "73%" },
];

function nombreCorto(nombre = "") {
  const txt = verNombre(nombre);
  if (txt.length <= 13) return txt;
  const [ap, nom] = txt.split(",").map((s) => s.trim());
  if (ap && nom) return `${nom[0]}. ${ap}`;
  return txt.slice(0, 13);
}

export default function CourtBoard({
  ataque,
  defensa,
  sinZona,
  resto,
  color,
  selectedId,
  onSelect,
  onRemove,
  onEnterZone,
  readOnly,
  showCotas,
}) {
  const [picker, setPicker] = useState(null); // { zone, sexo }

  const geom = useMemo(() => {
    const outerPath = pathFromMeters(
      [
        [0, 0],
        [40, 0],
        [40, 20],
        [0, 20],
      ],
      true,
    );
    const pBL = project(0, 20);
    const pBR = project(40, 20);
    const platformEdge = `M${pBL.x},${pBL.y} L${pBR.x},${pBR.y} L${pBR.x},${pBR.y + 8} L${pBL.x},${pBL.y + 8} Z`;
    const midLine = pathFromMeters([
      [20, 0],
      [20, 20],
    ]);

    const leftPill = pathFromMeters(pillPoints(6.67, 9.17, 10, 2.5), true);
    const leftFreePass = pathFromMeters(circlePoints(9.17, 10, 2.5), true);
    const leftPenTick = pathFromMeters([
      [9.17, 9.4],
      [9.17, 10.6],
    ]);
    const leftPostBase = project(6.67, 10, 0);
    const leftPostTop = project(6.67, 10, 3.3);
    const leftBaseRing = pathFromMeters(circlePoints(6.67, 10, 0.35, 20), true);

    const rightPill = pathFromMeters(pillPoints(30.83, 33.33, 10, 2.5), true);
    const rightFreePass = pathFromMeters(circlePoints(30.83, 10, 2.5), true);
    const rightPenTick = pathFromMeters([
      [30.83, 9.4],
      [30.83, 10.6],
    ]);
    const rightPostBase = project(33.33, 10, 0);
    const rightPostTop = project(33.33, 10, 3.3);
    const rightBaseRing = pathFromMeters(circlePoints(33.33, 10, 0.35, 20), true);

    const lblAtq = project(16.2, 10.4);
    const lblDef = project(23.8, 10.4);

    // Cotas
    const c40L = project(0, 20);
    const c40R = project(40, 20);
    const c20T = project(40, 0);
    const c20B = project(40, 20);
    const c667A = project(33.33, 13.8);
    const c667B = project(40, 13.8);
    const c667Guide = pathFromMeters([
      [33.33, 10],
      [33.33, 14.2],
    ]);
    const c25A = project(30.83, 10);
    const c25B = project(33.33, 10);
    const c5T = project(36.6, 7.5);
    const c5B = project(36.6, 12.5);
    const leftRefLine = pathFromMeters([
      [0, 10],
      [6.67, 10],
    ]);
    const postHeightTop = project(0, 10, 3.3);
    const postHeightBot = project(0, 10, 0);

    return {
      outerPath,
      platformEdge,
      midLine,
      leftPill,
      leftFreePass,
      leftPenTick,
      leftPostBase,
      leftPostTop,
      leftBaseRing,
      rightPill,
      rightFreePass,
      rightPenTick,
      rightPostBase,
      rightPostTop,
      rightBaseRing,
      lblAtq,
      lblDef,
      c40L,
      c40R,
      c20T,
      c20B,
      c667A,
      c667B,
      c667Guide,
      c25A,
      c25B,
      c5T,
      c5B,
      leftRefLine,
      postHeightTop,
      postHeightBot,
    };
  }, []);

  // Asignar jugadores en cancha a los 8 slots (4 Ataque + 4 Defensa)
  const { slotMap, extras } = useMemo(() => {
    const map = {};
    const usados = new Set();

    const asignarZona = (zona, lista) => {
      const varones = lista.filter((x) => x.p.sexo === "varon");
      const mujeres = lista.filter((x) => x.p.sexo === "mujer");
      const sinGenero = lista.filter((x) => x.p.sexo !== "varon" && x.p.sexo !== "mujer");

      const mSlots = SLOT_LAYOUT.filter((s) => s.zone === zona && s.sexo === "varon");
      const fSlots = SLOT_LAYOUT.filter((s) => s.zone === zona && s.sexo === "mujer");

      mSlots.forEach((sl, idx) => {
        if (varones[idx]) {
          map[sl.key] = varones[idx];
          usados.add(varones[idx].p.id);
        }
      });
      fSlots.forEach((sl, idx) => {
        if (mujeres[idx]) {
          map[sl.key] = mujeres[idx];
          usados.add(mujeres[idx].p.id);
        }
      });

      // Si hay jugadores sin género asignado, ocupan slots vacíos de esa zona
      const allZoneSlots = SLOT_LAYOUT.filter((s) => s.zone === zona);
      for (const x of sinGenero) {
        const libre = allZoneSlots.find((sl) => !map[sl.key]);
        if (libre) {
          map[libre.key] = x;
          usados.add(x.p.id);
        }
      }
    };

    asignarZona("ataque", ataque);
    asignarZona("defensa", defensa);

    const overflow = [...ataque, ...defensa, ...sinZona].filter((x) => !usados.has(x.p.id));
    return { slotMap: map, extras: overflow };
  }, [ataque, defensa, sinZona]);

  const disponiblesPicker = useMemo(() => {
    if (!picker) return [];
    const mismos = resto.filter((x) => !x.p.sexo || x.p.sexo === picker.sexo);
    return mismos.length > 0 ? mismos : resto;
  }, [picker, resto]);

  return (
    <div
      className="tech-grid-bg"
      style={{
        position: "relative",
        width: "100%",
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "8px 6px",
        overflow: "hidden",
      }}
    >
      <div style={{ position: "relative", width: "100%", maxWidth: 960, margin: "0 auto" }}>
        <svg
          viewBox="0 92 1000 326"
          style={{ width: "100%", height: "auto", display: "block", userSelect: "none" }}
          aria-label="Cancha oficial de Korfball 40x20m"
        >
          <path
            d={geom.platformEdge}
            fill={color.ring}
            fillOpacity="0.22"
            stroke={color.ring}
            strokeOpacity="0.6"
            strokeWidth="1"
          />
          <path
            d={geom.outerPath}
            fill="var(--court-fill)"
            fillOpacity="0.96"
            stroke={color.ring}
            strokeWidth="2.2"
          />
          <path d={geom.midLine} stroke={color.ring} strokeOpacity="0.8" strokeWidth="1.8" />

          <text
            x={geom.lblAtq.x}
            y={geom.lblAtq.y}
            textAnchor="end"
            fill={MUTED}
            fillOpacity="0.6"
            fontFamily="JetBrains Mono, monospace"
            fontSize="13"
            fontWeight="800"
            letterSpacing="2"
          >
            ATAQUE
          </text>
          <text
            x={geom.lblDef.x}
            y={geom.lblDef.y}
            textAnchor="start"
            fill={MUTED}
            fillOpacity="0.6"
            fontFamily="JetBrains Mono, monospace"
            fontSize="13"
            fontWeight="800"
            letterSpacing="2"
          >
            DEFENSA
          </text>

          <path
            d={geom.leftPill}
            fill={color.ring}
            fillOpacity="0.06"
            stroke="var(--court-area-stroke)"
            strokeOpacity="0.85"
            strokeWidth="1.5"
          />
          <path
            d={geom.leftFreePass}
            fill="none"
            stroke={color.ring}
            strokeOpacity="0.5"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <path d={geom.leftPenTick} stroke="var(--court-area-stroke)" strokeWidth="2" />
          <path
            d={geom.leftBaseRing}
            fill="var(--court-basket-fill)"
            stroke="var(--court-post-stroke)"
            strokeWidth="1.2"
          />

          <path
            d={geom.rightPill}
            fill={color.ring}
            fillOpacity="0.06"
            stroke="var(--court-area-stroke)"
            strokeOpacity="0.85"
            strokeWidth="1.5"
          />
          <path
            d={geom.rightFreePass}
            fill="none"
            stroke={color.ring}
            strokeOpacity="0.5"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <path d={geom.rightPenTick} stroke="var(--court-area-stroke)" strokeWidth="2" />
          <path
            d={geom.rightBaseRing}
            fill="var(--court-basket-fill)"
            stroke="var(--court-post-stroke)"
            strokeWidth="1.2"
          />

          {/* Poste izquierdo */}
          <g>
            <line
              x1={geom.leftPostBase.x}
              y1={geom.leftPostBase.y}
              x2={geom.leftPostTop.x}
              y2={geom.leftPostTop.y}
              stroke="var(--court-post-stroke)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <ellipse
              cx={geom.leftPostTop.x + 8}
              cy={geom.leftPostTop.y + 2}
              rx="10"
              ry="4.5"
              fill={FLUOR}
              fillOpacity="0.7"
              stroke="var(--court-post-stroke)"
              strokeWidth="1.8"
            />
            <path
              d={`M${geom.leftPostTop.x - 2},${geom.leftPostTop.y + 2} L${geom.leftPostTop.x + 1},${geom.leftPostTop.y + 12} Q${geom.leftPostTop.x + 8},${geom.leftPostTop.y + 15} ${geom.leftPostTop.x + 15},${geom.leftPostTop.y + 12} L${geom.leftPostTop.x + 18},${geom.leftPostTop.y + 2}`}
              fill={FLUOR}
              fillOpacity="0.35"
              stroke="var(--court-post-stroke)"
              strokeWidth="1.5"
            />
          </g>

          {/* Poste derecho */}
          <g>
            <line
              x1={geom.rightPostBase.x}
              y1={geom.rightPostBase.y}
              x2={geom.rightPostTop.x}
              y2={geom.rightPostTop.y}
              stroke="var(--court-post-stroke)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <ellipse
              cx={geom.rightPostTop.x - 8}
              cy={geom.rightPostTop.y + 2}
              rx="10"
              ry="4.5"
              fill={FLUOR}
              fillOpacity="0.7"
              stroke="var(--court-post-stroke)"
              strokeWidth="1.8"
            />
            <path
              d={`M${geom.rightPostTop.x - 18},${geom.rightPostTop.y + 2} L${geom.rightPostTop.x - 15},${geom.rightPostTop.y + 12} Q${geom.rightPostTop.x - 8},${geom.rightPostTop.y + 15} ${geom.rightPostTop.x - 1},${geom.rightPostTop.y + 12} L${geom.rightPostTop.x + 2},${geom.rightPostTop.y + 2}`}
              fill={FLUOR}
              fillOpacity="0.35"
              stroke="var(--court-post-stroke)"
              strokeWidth="1.5"
            />
          </g>

          {showCotas && (
            <g
              className="font-mono-tech"
              fill={ACCENT_TEXT}
              stroke={ACCENT_TEXT}
              strokeWidth="1.2"
              opacity="0.95"
            >
              <path d={geom.leftRefLine} strokeDasharray="4 3" fill="none" />
              <line
                x1={geom.postHeightBot.x - 14}
                y1={geom.postHeightBot.y}
                x2={geom.postHeightTop.x - 14}
                y2={geom.postHeightTop.y}
              />
              <text
                x={geom.postHeightBot.x - 20}
                y={(geom.postHeightBot.y + geom.postHeightTop.y) / 2}
                textAnchor="end"
                fontSize="11"
                fontWeight="700"
                stroke="none"
              >
                3m
              </text>

              <line x1={geom.c40L.x} y1={geom.c40L.y + 24} x2={geom.c40R.x} y2={geom.c40R.y + 24} />
              <line x1={geom.c40L.x} y1={geom.c40L.y + 18} x2={geom.c40L.x} y2={geom.c40L.y + 30} />
              <line x1={geom.c40R.x} y1={geom.c40R.y + 18} x2={geom.c40R.x} y2={geom.c40R.y + 30} />
              <rect x="470" y={geom.c40L.y + 14} width="60" height="18" fill={INK} stroke="none" />
              <text
                x="500"
                y={geom.c40L.y + 27}
                textAnchor="middle"
                fontSize="12"
                fontWeight="800"
                stroke="none"
              >
                40m
              </text>

              <line x1={geom.c20T.x + 22} y1={geom.c20T.y} x2={geom.c20B.x + 22} y2={geom.c20B.y} />
              <text
                x={(geom.c20T.x + geom.c20B.x) / 2 + 34}
                y={(geom.c20T.y + geom.c20B.y) / 2}
                fontSize="12"
                fontWeight="800"
                stroke="none"
              >
                20m
              </text>

              <path d={geom.c667Guide} strokeDasharray="3 3" fill="none" opacity="0.65" />
              <line x1={geom.c667A.x} y1={geom.c667A.y} x2={geom.c667B.x} y2={geom.c667B.y} />
              <text
                x={(geom.c667A.x + geom.c667B.x) / 2}
                y={geom.c667A.y + 14}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                stroke="none"
              >
                6.67m
              </text>

              <line x1={geom.c25A.x} y1={geom.c25A.y - 26} x2={geom.c25B.x} y2={geom.c25B.y - 26} />
              <text
                x={(geom.c25A.x + geom.c25B.x) / 2}
                y={geom.c25A.y - 31}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                stroke="none"
              >
                2.5m
              </text>

              <line x1={geom.c5T.x} y1={geom.c5T.y} x2={geom.c5B.x} y2={geom.c5B.y} />
              <text
                x={geom.c5T.x + 8}
                y={(geom.c5T.y + geom.c5B.y) / 2 + 4}
                fontSize="10"
                fontWeight="700"
                stroke="none"
              >
                5m
              </text>
            </g>
          )}
        </svg>

        {/* Capa interactiva de los 8 slots */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
          }}
        >
          {SLOT_LAYOUT.map((cfg) => {
            const x = slotMap[cfg.key];
            const sim = SEXO[cfg.sexo].sim;
            if (x) {
              const isSelected = selectedId === x.p.id;
              const dorsal = x.s.dorsal ?? x.p.numero ?? "–";
              const baseClass =
                x.p.sexo === "mujer"
                  ? "slot-female"
                  : x.p.sexo === "varon"
                    ? "slot-male"
                    : "slot-male";
              return (
                <div
                  key={cfg.key}
                  style={{
                    position: "absolute",
                    left: cfg.left,
                    top: cfg.top,
                    transform: "translate(-50%, -50%)",
                    pointerEvents: "auto",
                  }}
                >
                  <div
                    role={readOnly ? undefined : "button"}
                    tabIndex={readOnly ? undefined : 0}
                    onClick={readOnly ? undefined : () => onSelect(x.p.id)}
                    onKeyDown={
                      readOnly
                        ? undefined
                        : (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelect(x.p.id);
                            }
                          }
                    }
                    className={`${baseClass} ${isSelected ? "slot-selected" : ""}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4,
                      minWidth: 32,
                      padding: "4px 7px",
                      cursor: readOnly ? "default" : "pointer",
                      userSelect: "none",
                    }}
                  >
                    <span className="font-mono-tech" style={{ fontSize: 12, fontWeight: 900 }}>
                      {dorsal}
                    </span>
                    <span
                      className="hidden md:inline font-mono-tech"
                      style={{ fontSize: 11, fontWeight: 800 }}
                    >
                      {SEXO[x.p.sexo]?.sim || sim}
                    </span>
                    <span
                      className="hidden md:inline font-mono-tech"
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        maxWidth: 58,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        color: isSelected ? ON_FLUOR : TEXT,
                      }}
                    >
                      {nombreCorto(x.p.nombre)}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        title="Sacar al banco"
                        aria-label={`Sacar a ${verNombre(x.p.nombre)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemove(x);
                        }}
                        className="hidden md:inline"
                        style={{
                          background: "transparent",
                          border: "none",
                          padding: "0 2px",
                          fontSize: 13,
                          fontWeight: 800,
                          lineHeight: 1,
                          color: isSelected ? ON_FLUOR : MUTED,
                          cursor: "pointer",
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            if (readOnly) return null;

            return (
              <div
                key={cfg.key}
                style={{
                  position: "absolute",
                  left: cfg.left,
                  top: cfg.top,
                  transform: "translate(-50%, -50%)",
                  pointerEvents: "auto",
                }}
              >
                <button
                  type="button"
                  onClick={() => setPicker({ zone: cfg.zone, sexo: cfg.sexo })}
                  className={`font-mono-tech ${cfg.sexo === "varon" ? "slot-empty-m" : "slot-empty-f"}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 3,
                    padding: "4px 7px",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  <span>+</span>
                  <span>{sim}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Excedentes / sin zona */}
      {extras.length > 0 && (
        <div
          style={{
            marginTop: 8,
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            justifyContent: "center",
          }}
        >
          {extras.map((x) => {
            const isSelected = selectedId === x.p.id;
            return (
              <button
                key={x.p.id}
                type="button"
                onClick={readOnly ? undefined : () => onSelect(x.p.id)}
                className="font-mono-tech"
                style={{
                  padding: "4px 8px",
                  fontSize: 11,
                  fontWeight: 700,
                  border: `1px solid ${LINE}`,
                  background: isSelected ? FLUOR : SURFACE,
                  color: isSelected ? ON_FLUOR : TEXT,
                  cursor: readOnly ? "default" : "pointer",
                }}
              >
                #{x.s.dorsal ?? x.p.numero ?? "–"} {nombreCorto(x.p.nombre)}
              </button>
            );
          })}
        </div>
      )}

      {/* Popover rápido al tocar slot vacío */}
      {picker && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 30,
            width: 260,
            maxWidth: "92%",
            background: SURFACE,
            border: `1px solid ${LINE}`,
            padding: 10,
            boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: `1px solid ${LINE_SOFT}`,
              paddingBottom: 6,
              marginBottom: 8,
            }}
          >
            <span
              className="font-mono-tech"
              style={{ fontSize: 11, fontWeight: 800, color: ACCENT_TEXT }}
            >
              {picker.zone === "ataque" ? "ATAQUE" : "DEFENSA"} ·{" "}
              {picker.sexo === "varon" ? "VARONES ♂" : "MUJERES ♀"}
            </span>
            <button
              type="button"
              onClick={() => setPicker(null)}
              style={{
                background: "transparent",
                border: "none",
                color: MUTED,
                fontSize: 15,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              ×
            </button>
          </div>
          {disponiblesPicker.length === 0 ? (
            <p className="font-mono-tech" style={{ fontSize: 11, color: FAINT, padding: "6px 0" }}>
              No hay jugadores disponibles en el banco.
            </p>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
                maxHeight: 190,
                overflowY: "auto",
              }}
            >
              {disponiblesPicker.map((x) => (
                <button
                  key={x.p.id}
                  type="button"
                  onClick={() => {
                    onEnterZone(x, picker.zone);
                    setPicker(null);
                  }}
                  className="font-mono-tech"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "7px 8px",
                    border: `1px solid ${LINE_SOFT}`,
                    background: INK,
                    color: TEXT,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <span
                    style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                  >
                    <strong style={{ color: SEXO[x.p.sexo]?.color || TEXT }}>
                      #{x.s.dorsal ?? x.p.numero ?? "–"}
                    </strong>{" "}
                    {nombreCorto(x.p.nombre)}
                  </span>
                  <span style={{ fontSize: 10, color: ACCENT_TEXT, flexShrink: 0 }}>ENTRAR</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
