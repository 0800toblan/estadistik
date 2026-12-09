import { useState } from "react";
import { Award, ChevronDown, ChevronUp, Info } from "lucide-react";
import { verNombre } from "../lib/formatters";
import { REGLAS_VALORACION } from "../lib/mvp";
import {
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  GOLD,
  GOLD_SOFT,
  INK,
  LINE,
  MUTED,
  SURFACE,
  TEXT,
} from "../lib/constants";

export function ValoracionGlosario({ defaultOpen = false }) {
  const [abierto, setAbierto] = useState(defaultOpen);

  return (
    <div style={{ border: `1px solid ${LINE}`, background: SURFACE }}>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="font-mono-tech flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[11px] font-bold tracking-[0.06em] uppercase"
        style={{
          background: "transparent",
          border: "none",
          color: MUTED,
          cursor: "pointer",
        }}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Info size={14} color={ACCENT_TEXT} className="shrink-0" />
          <span className="truncate">Criterio de evaluación y valoración MVP</span>
        </span>
        {abierto ? (
          <ChevronUp size={16} className="shrink-0" />
        ) : (
          <ChevronDown size={16} className="shrink-0" />
        )}
      </button>

      {abierto && (
        <div
          className="grid grid-cols-1 gap-2.5 px-3.5 pb-3.5 pt-2 sm:grid-cols-2"
          style={{ borderTop: `1px solid ${LINE}` }}
        >
          {REGLAS_VALORACION.map((r) => (
            <div
              key={r.tipo}
              style={{
                border: `1px solid ${LINE}`,
                background: INK,
                padding: "8px 10px",
              }}
            >
              <p
                className="font-mono-tech text-[10px] font-extrabold uppercase"
                style={{
                  color:
                    r.tipo === "pos"
                      ? ACCENT_TEXT
                      : r.tipo === "neg"
                        ? "var(--danger)"
                        : r.tipo === "ef"
                          ? GOLD
                          : TEXT,
                }}
              >
                {r.etiqueta}
              </p>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: MUTED }}>
                {r.detalle}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MvpCard({ titulo, mvp, subtitulo, onClick, enVivo = false }) {
  if (!mvp) return null;
  const { player, team, detalle } = mvp;
  const valStr = detalle.valoracion > 0 ? `+${detalle.valoracion}` : String(detalle.valoracion);
  const efTexto =
    detalle.tiros > 0
      ? `${Math.round(detalle.efectividadPct)}% (${detalle.puntos}/${detalle.tiros})`
      : "—";

  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className="w-full text-left"
      style={{
        border: `1px solid ${enVivo ? ACCENT_LINE : GOLD}`,
        background: SURFACE,
        padding: "12px 14px",
        cursor: onClick ? "pointer" : "default",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono-tech inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-extrabold tracking-[0.08em] uppercase"
              style={{
                background: enVivo ? ACCENT_SOFT : GOLD_SOFT,
                color: enVivo ? ACCENT_TEXT : GOLD,
                border: `1px solid ${enVivo ? ACCENT_LINE : GOLD}`,
              }}
            >
              <Award size={12} /> {titulo}
            </span>
            {mvp.etiquetaSexo && (
              <span
                className="font-mono-tech px-2 py-0.5 text-[10px] font-extrabold uppercase"
                style={{
                  background: INK,
                  color: TEXT,
                  border: `1px solid ${LINE}`,
                }}
              >
                {mvp.etiquetaSexo}
              </span>
            )}
            {subtitulo && (
              <span
                className="font-mono-tech text-[10px] font-bold uppercase"
                style={{ color: MUTED }}
              >
                {subtitulo}
              </span>
            )}
          </div>

          <p
            className="font-display mt-1.5 truncate text-lg font-black uppercase sm:text-xl"
            style={{ color: TEXT }}
          >
            {verNombre(player.nombre)}
          </p>
          {team?.nombre && (
            <p
              className="font-mono-tech truncate text-[11px] font-bold uppercase"
              style={{ color: MUTED }}
            >
              {team.nombre}
            </p>
          )}
        </div>

        <div
          className="shrink-0 text-right"
          style={{
            border: `1px solid ${enVivo ? ACCENT_LINE : GOLD}`,
            background: INK,
            padding: "6px 12px",
          }}
        >
          <p
            className="font-mono-tech text-[9px] font-bold tracking-[0.1em] uppercase"
            style={{ color: MUTED }}
          >
            VALORACIÓN
          </p>
          <p
            className="font-mono-tech tabular-nums text-2xl font-black leading-tight"
            style={{ color: enVivo ? ACCENT_TEXT : GOLD }}
          >
            {valStr}
          </p>
        </div>
      </div>

      <div
        className="font-mono-tech mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-[11px] font-bold"
        style={{ borderTop: `1px solid ${LINE}`, color: MUTED }}
      >
        <span>
          <strong style={{ color: TEXT }}>{detalle.puntos}</strong> PTS
        </span>
        <span>
          <strong style={{ color: TEXT }}>{detalle.asistencias}</strong> ASIST
        </span>
        <span>
          <strong style={{ color: TEXT }}>{detalle.rebotes}</strong> REB
        </span>
        <span>
          <strong style={{ color: TEXT }}>{detalle.recuperaciones}</strong> REC
        </span>
        <span>
          EF <strong style={{ color: TEXT }}>{efTexto}</strong>
        </span>
        {detalle.ajuste !== 0 && (
          <span style={{ color: detalle.ajuste > 0 ? ACCENT_TEXT : "var(--danger)" }}>
            {detalle.ajuste > 0 ? `+${detalle.ajuste}` : detalle.ajuste}
            <span className="hidden sm:inline"> EFECTIVIDAD</span>
          </span>
        )}
        {detalle.negativas > 0 && (
          <span style={{ color: "var(--danger)" }}>
            -{detalle.negativas}
            <span className="hidden sm:inline"> NEGATIVAS</span>
          </span>
        )}
      </div>
    </Wrapper>
  );
}
