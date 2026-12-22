import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Minus,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import {
  ACCIONES,
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  COLOR_A,
  COLOR_B,
  ELEVATED,
  FLUOR,
  GOLD,
  GOLD_LINE,
  GOLD_SOFT,
  INK,
  LINE,
  MUTED,
  ON_FLUOR,
  ORANGE,
  ORANGE_SOFT,
  RED,
  SEXO,
  SURFACE,
  TEXT,
  btnPrimary,
} from "../lib/constants";
import { verNombre } from "../lib/formatters";

function sortPlayersByGenderAndNumber(players = []) {
  const rankSexo = (sexo) => (sexo === "varon" ? 0 : sexo === "mujer" ? 1 : 2);
  return [...players].sort((a, b) => {
    const diffS = rankSexo(a.sexo) - rankSexo(b.sexo);
    if (diffS !== 0) return diffS;
    const na = Number(a.numero);
    const nb = Number(b.numero);
    if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
    return String(a.nombre || "").localeCompare(String(b.nombre || ""), "es");
  });
}

function formatRevisionTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
}

export function RevisionChangesDrawer({
  cambios = [],
  open,
  onToggle,
  teamAId,
  teamAName,
  teamBName,
}) {
  if (!cambios.length && !open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="font-mono-tech"
        style={{
          minHeight: 44,
          padding: "0 14px",
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          background: ELEVATED,
          color: MUTED,
          border: `1px solid ${LINE}`,
          fontSize: 11,
          fontWeight: 800,
          letterSpacing: "0.06em",
          cursor: "pointer",
        }}
      >
        <History size={14} />
        <span>CAMBIOS EN REVISIÓN (0)</span>
        <ChevronDown size={14} />
      </button>
    );
  }

  return (
    <div style={{ width: "100%" }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="font-mono-tech"
        style={{
          minHeight: 44,
          padding: "0 14px",
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          background: open ? GOLD_SOFT : ELEVATED,
          color: open ? GOLD : TEXT,
          border: `1px solid ${open ? GOLD_LINE : LINE}`,
          fontSize: 11,
          fontWeight: 800,
          letterSpacing: "0.06em",
          cursor: "pointer",
        }}
      >
        <History size={14} />
        <span>CAMBIOS EN REVISIÓN ({cambios.length})</span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {open && (
        <div
          style={{
            marginTop: 10,
            border: `1px solid ${GOLD_LINE}`,
            background: INK,
            padding: 12,
            display: "flex",
            flexDirection: "column",
            gap: 6,
            maxHeight: 280,
            overflowY: "auto",
          }}
        >
          {cambios.length === 0 ? (
            <div className="font-mono-tech" style={{ fontSize: 12, color: MUTED }}>
              Todavía no se realizaron ajustes durante esta revisión.
            </div>
          ) : (
            [...cambios].reverse().map((c) => {
              const esLocal = c.equipo_id === teamAId;
              const eqNombre = esLocal ? teamAName : teamBName;
              const deltaTxt = c.delta > 0 ? `+${c.delta}` : `${c.delta}`;
              return (
                <div
                  key={c.id}
                  className="font-mono-tech"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "8px 10px",
                    background: SURFACE,
                    border: `1px solid ${LINE}`,
                    fontSize: 11,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <span
                      style={{
                        padding: "2px 6px",
                        fontSize: 10,
                        fontWeight: 800,
                        color: esLocal ? COLOR_A.text : COLOR_B.text,
                        background: esLocal ? COLOR_A.bg : COLOR_B.bg,
                        border: `1px solid ${esLocal ? COLOR_A.ring : COLOR_B.ring}`,
                      }}
                    >
                      {eqNombre}
                    </span>
                    <span style={{ color: TEXT, fontWeight: 700 }}>
                      {c.dorsal !== null && c.dorsal !== undefined ? `#${c.dorsal} ` : ""}
                      {c.jugador_nombre}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span
                      style={{
                        fontWeight: 800,
                        color: c.delta > 0 ? ACCENT_TEXT : RED,
                      }}
                    >
                      {c.stat_label} ({deltaTxt})
                    </span>
                    {c.creado_en && (
                      <span style={{ color: MUTED, fontSize: 10 }}>
                        {formatRevisionTime(c.creado_en)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default function RevisionMatchPanel({
  teamA,
  teamB,
  playersA = [],
  playersB = [],
  scoreA = 0,
  scoreB = 0,
  getStat,
  getDorsal,
  noJuegaMap = {},
  bump,
  canEdit = false,
  revisionCambios = [],
  onFinalize,
}) {
  const [mobileTeam, setMobileTeam] = useState("A");
  const [changesOpen, setChangesOpen] = useState(false);

  const renderTeamColumn = (team, players, colorCfg, sideLabel) => {
    const sorted = sortPlayersByGenderAndNumber(players);
    const varones = sorted.filter((p) => p.sexo === "varon");
    const mujeres = sorted.filter((p) => p.sexo === "mujer");
    const otros = sorted.filter((p) => p.sexo !== "varon" && p.sexo !== "mujer");

    const groups = [
      {
        key: "varon",
        title: "VARONES",
        sim: SEXO.varon.sim,
        color: SEXO.varon.color,
        list: varones,
      },
      {
        key: "mujer",
        title: "MUJERES",
        sim: SEXO.mujer.sim,
        color: SEXO.mujer.color,
        list: mujeres,
      },
      ...(otros.length > 0
        ? [{ key: "otro", title: "SIN DEFINIR", sim: "•", color: MUTED, list: otros }]
        : []),
    ];

    return (
      <section
        style={{
          border: `1px solid ${LINE}`,
          background: SURFACE,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
        }}
      >
        <header
          style={{
            padding: "12px 14px",
            borderBottom: `1px solid ${LINE}`,
            background: colorCfg.bg,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              className="font-mono-tech"
              style={{ fontSize: 10, fontWeight: 800, color: MUTED, letterSpacing: "0.08em" }}
            >
              {sideLabel}
            </div>
            <h2
              className="font-display"
              style={{
                margin: 0,
                fontSize: 18,
                fontWeight: 900,
                color: colorCfg.text,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {team?.nombre || sideLabel}
            </h2>
          </div>
          <span
            className="font-mono-tech"
            style={{
              padding: "4px 10px",
              background: INK,
              border: `1px solid ${colorCfg.ring}`,
              color: colorCfg.text,
              fontSize: 14,
              fontWeight: 900,
            }}
          >
            {team?.id === teamA?.id ? scoreA : scoreB} PTS
          </span>
        </header>

        <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 16 }}>
          {groups.map((g) => (
            <div key={g.key} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div
                className="font-mono-tech"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: g.color,
                  borderBottom: `1px solid ${LINE}`,
                  paddingBottom: 4,
                }}
              >
                <span>
                  {g.title} {g.sim}
                </span>
                <span style={{ color: MUTED }}>{g.list.length}</span>
              </div>

              {g.list.length === 0 ? (
                <div className="font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                  Sin jugadores cargados.
                </div>
              ) : (
                g.list.map((p) => {
                  const st = getStat(p.id);
                  const dorsal = getDorsal(p);
                  const noJuega = Boolean(noJuegaMap[p.id]);

                  return (
                    <div
                      key={p.id}
                      style={{
                        border: `1px solid ${LINE}`,
                        background: INK,
                        padding: 10,
                        opacity: noJuega ? 0.55 : 1,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                          <span
                            className="font-mono-tech"
                            style={{
                              minWidth: 28,
                              padding: "2px 6px",
                              textAlign: "center",
                              background: SURFACE,
                              border: `1px solid ${LINE}`,
                              color: g.color,
                              fontSize: 12,
                              fontWeight: 900,
                            }}
                          >
                            {dorsal !== null && dorsal !== undefined ? dorsal : "—"}
                          </span>
                          <span
                            style={{
                              fontSize: 14,
                              fontWeight: 800,
                              color: TEXT,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {verNombre(p.nombre)}
                          </span>
                          {noJuega && (
                            <span
                              className="font-mono-tech"
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                padding: "2px 6px",
                                border: `1px solid ${LINE}`,
                                color: MUTED,
                              }}
                            >
                              NO JUEGA
                            </span>
                          )}
                        </div>
                        <span
                          className="font-mono-tech"
                          style={{ fontSize: 11, fontWeight: 800, color: ACCENT_TEXT }}
                        >
                          {st.puntos} PTS · {st.asistencias} ASIST
                        </span>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
                          gap: 6,
                        }}
                      >
                        {ACCIONES.map((acc) => {
                          const val = acc.val(st);
                          const accentTone =
                            acc.tono === "gol"
                              ? ACCENT_TEXT
                              : acc.tono === "amarilla"
                                ? ORANGE
                                : acc.tono === "roja"
                                  ? RED
                                  : TEXT;

                          return (
                            <div
                              key={acc.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                border: `1px solid ${LINE}`,
                                background: SURFACE,
                                padding: "2px 4px",
                                gap: 4,
                              }}
                            >
                              <button
                                type="button"
                                disabled={!canEdit || val <= 0}
                                onClick={() => bump(p.id, acc.field, -1)}
                                aria-label={`Restar ${acc.label} a ${p.nombre}`}
                                style={{
                                  minWidth: 32,
                                  minHeight: 38,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  background: "transparent",
                                  border: "none",
                                  color: val > 0 && canEdit ? TEXT : MUTED,
                                  opacity: !canEdit || val <= 0 ? 0.35 : 1,
                                  cursor: !canEdit || val <= 0 ? "default" : "pointer",
                                }}
                              >
                                <Minus size={13} />
                              </button>

                              <div style={{ textAlign: "center", minWidth: 0, flex: 1 }}>
                                <div
                                  className="font-mono-tech"
                                  style={{
                                    fontSize: 9,
                                    fontWeight: 700,
                                    color: MUTED,
                                    textTransform: "uppercase",
                                    lineHeight: 1.1,
                                  }}
                                >
                                  {acc.label}
                                </div>
                                <div
                                  className="font-mono-tech"
                                  style={{
                                    fontSize: 13,
                                    fontWeight: 900,
                                    color: val > 0 ? accentTone : MUTED,
                                  }}
                                >
                                  {val}
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={!canEdit}
                                onClick={() => bump(p.id, acc.field, 1)}
                                aria-label={`Sumar ${acc.label} a ${p.nombre}`}
                                style={{
                                  minWidth: 32,
                                  minHeight: 38,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  background: "transparent",
                                  border: "none",
                                  color: canEdit ? ACCENT_TEXT : MUTED,
                                  opacity: canEdit ? 1 : 0.35,
                                  cursor: canEdit ? "pointer" : "default",
                                }}
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Barra superior de modo revisión */}
      <section
        style={{
          border: `1px solid ${ORANGE}`,
          background: SURFACE,
          padding: 14,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span
              className="font-mono-tech"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                fontWeight: 800,
                color: ORANGE,
                background: ORANGE_SOFT,
                border: `1px solid ${ORANGE}`,
                padding: "3px 8px",
                alignSelf: "flex-start",
              }}
            >
              <SlidersHorizontal size={12} />
              <span>EN REVISIÓN · MODO REAJUSTE</span>
            </span>
            <span style={{ fontSize: 13, color: MUTED }}>
              Los ajustes modifican la planilla directamente sin generar nuevas incidencias en el
              minuto a minuto.
            </span>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onFinalize}
              style={{
                ...btnPrimary,
                minHeight: 44,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: FLUOR,
                color: ON_FLUOR,
              }}
            >
              <CheckCircle2 size={15} />
              <span>FINALIZAR REVISIÓN</span>
            </button>
          )}
        </div>

        <RevisionChangesDrawer
          cambios={revisionCambios}
          open={changesOpen}
          onToggle={() => setChangesOpen((v) => !v)}
          teamAId={teamA?.id}
          teamAName={teamA?.nombre || "Local"}
          teamBName={teamB?.nombre || "Visitante"}
        />
      </section>

      {/* Tabs de equipo solo en pantallas chicas */}
      <div className="grid grid-cols-2 gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTeam("A")}
          className="font-mono-tech"
          style={{
            minHeight: 44,
            padding: "0 12px",
            fontSize: 12,
            fontWeight: 800,
            border: `1px solid ${mobileTeam === "A" ? ACCENT_LINE : LINE}`,
            background: mobileTeam === "A" ? ACCENT_SOFT : SURFACE,
            color: mobileTeam === "A" ? ACCENT_TEXT : MUTED,
            cursor: "pointer",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {teamA?.nombre || "LOCAL"} ({scoreA})
        </button>
        <button
          type="button"
          onClick={() => setMobileTeam("B")}
          className="font-mono-tech"
          style={{
            minHeight: 44,
            padding: "0 12px",
            fontSize: 12,
            fontWeight: 800,
            border: `1px solid ${mobileTeam === "B" ? COLOR_B.ring : LINE}`,
            background: mobileTeam === "B" ? COLOR_B.bg : SURFACE,
            color: mobileTeam === "B" ? COLOR_B.text : MUTED,
            cursor: "pointer",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {teamB?.nombre || "VISITANTE"} ({scoreB})
        </button>
      </div>

      {/* Grilla 1 columna mobile / 2 columnas desktop */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={mobileTeam === "A" ? "block" : "hidden lg:block"}>
          {renderTeamColumn(teamA, playersA, COLOR_A, "EQUIPO LOCAL")}
        </div>
        <div className={mobileTeam === "B" ? "block" : "hidden lg:block"}>
          {renderTeamColumn(teamB, playersB, COLOR_B, "EQUIPO VISITANTE")}
        </div>
      </div>
    </div>
  );
}
