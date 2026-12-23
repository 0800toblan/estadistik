import { useMemo, useState, useEffect } from "react";
import { ChevronRight, FileText, Sparkles, Terminal } from "lucide-react";
import MateIcon from "../components/MateIcon";
import { supabase } from "../lib/supabase";
import {
  COLOR_A,
  COLOR_B,
  FLUOR,
  ON_FLUOR,
  ACCENT_TEXT,
  ACCENT_LINE,
  GOLD,
  GOLD_SOFT,
  GOLD_LINE,
  DONATION_URL,
  ELEVATED,
  FAINT,
  TEXT,
  MUTED,
  LINE,
  LINE_SOFT,
  INK,
  SURFACE,
  MARQUEE_BG,
  MARQUEE_TEXT,
  ORANGE,
} from "../lib/constants";
import { fmtFecha, fmtRelojNeto } from "../lib/formatters";
import { matchesOf, teamsOf, teamName, matchScore } from "../lib/helpers";
import { periodoCorto, segundosDeEvento } from "../lib/clock";
import { calcularEstadoTimer } from "../lib/timer";

export function FlipLink({ num, label, count, onClick }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className="flip-link-row"
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, minWidth: 0, flex: 1 }}>
        <span
          className="font-mono-tech tabular-nums"
          style={{ fontSize: 11, fontWeight: 700, color: ACCENT_TEXT, flexShrink: 0 }}
        >
          [{num}]
        </span>
        <span
          className="flip-link-stack font-display"
          style={{
            fontSize: "clamp(1.45rem, 6vw, 4.2rem)",
            fontWeight: 900,
            letterSpacing: "-0.02em",
            textTransform: "uppercase",
            color: TEXT,
          }}
        >
          <span className="flip-link-front">{label}</span>
          <span className="flip-link-back" aria-hidden="true">
            {label}
          </span>
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        {count !== undefined && (
          <span
            className="font-mono-tech tabular-nums"
            style={{
              border: `1px solid ${LINE}`,
              background: INK,
              padding: "3px 8px",
              fontSize: 11,
              fontWeight: 700,
              color: MUTED,
            }}
          >
            {String(count).padStart(2, "0")}
          </span>
        )}
        <ChevronRight size={20} color={ACCENT_TEXT} />
      </div>
    </div>
  );
}

export default function HomeView({
  db,
  syncMatchRow,
  syncStatRow,
  removeStatRow,
  setView,
  ligaId,
  liga,
  user,
  canEdit,
  onOpenLogin,
  onOpenAdmin,
  onOpenPrivacy,
}) {
  const partidosLiga = useMemo(() => matchesOf(db, ligaId), [db, ligaId]);
  const equiposLiga = useMemo(() => teamsOf(db, ligaId), [db, ligaId]);

  const partidoEnVivo = useMemo(
    () => partidosLiga.find((m) => m.estado === "en_curso") || null,
    [partidosLiga],
  );

  const proximoPartido = useMemo(() => {
    if (partidoEnVivo) return null;
    const pendientes = partidosLiga
      .filter((m) => m.estado === "pendiente")
      .sort((a, b) =>
        `${a.fecha || ""}${a.hora || ""}`.localeCompare(`${b.fecha || ""}${b.hora || ""}`),
      );
    return pendientes[0] || null;
  }, [partidosLiga, partidoEnVivo]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [realtimeOk, setRealtimeOk] = useState(false);
  const [ultimaAccionTexto, setUltimaAccionTexto] = useState("");

  // Tick local del timer del partido en curso
  useEffect(() => {
    setNowMs(Date.now());
    if (!partidoEnVivo?.reloj_corriendo && !partidoEnVivo?.timeout_activo) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [
    partidoEnVivo?.id,
    partidoEnVivo?.reloj_corriendo,
    partidoEnVivo?.reloj_actualizado_en,
    partidoEnVivo?.timeout_activo,
    partidoEnVivo?.timeout_inicio_en,
  ]);

  // Sincronización en tiempo real de partidos de la liga en el inicio (PC + celular)
  useEffect(() => {
    if (!ligaId || typeof supabase?.channel !== "function") return;
    const refrescarLiga = async () => {
      const { data: matchRows } = await supabase.from("matches").select("*").eq("liga_id", ligaId);
      if (Array.isArray(matchRows)) {
        matchRows.forEach((row) => syncMatchRow?.(row));
        setNowMs(Date.now());
      }
      if (partidoEnVivo?.id) {
        const { data: statsRows } = await supabase
          .from("stats")
          .select("*")
          .eq("partido_id", partidoEnVivo.id);
        if (Array.isArray(statsRows)) {
          statsRows.forEach((row) => syncStatRow?.(row));
        }
      }
    };

    const channel = supabase
      .channel(`home-live-${ligaId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "matches",
          filter: `liga_id=eq.${ligaId}`,
        },
        (payload) => {
          if (payload?.new) {
            syncMatchRow?.(payload.new);
            setNowMs(Date.now());
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "stats",
          ...(partidoEnVivo?.id ? { filter: `partido_id=eq.${partidoEnVivo.id}` } : {}),
        },
        (payload) => {
          if (!partidoEnVivo?.id) return;
          if (payload?.eventType === "DELETE" && payload?.old?.id) {
            removeStatRow?.(payload.old.id);
          } else if (payload?.new?.partido_id === partidoEnVivo.id) {
            syncStatRow?.(payload.new);
          }
        },
      )
      .subscribe((status) => {
        setRealtimeOk(status === "SUBSCRIBED");
      });

    const alVolver = () => {
      if (document.visibilityState === "visible") refrescarLiga();
    };
    window.addEventListener("focus", refrescarLiga);
    window.addEventListener("online", refrescarLiga);
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      setRealtimeOk(false);
      window.removeEventListener("focus", refrescarLiga);
      window.removeEventListener("online", refrescarLiga);
      document.removeEventListener("visibilitychange", alVolver);
      supabase.removeChannel(channel);
    };
  }, [ligaId, partidoEnVivo?.id, syncMatchRow, syncStatRow, removeStatRow]);

  useEffect(() => {
    if (!ligaId || realtimeOk) return;
    const id = setInterval(async () => {
      const { data: matchRows } = await supabase.from("matches").select("*").eq("liga_id", ligaId);
      if (Array.isArray(matchRows)) {
        matchRows.forEach((row) => syncMatchRow?.(row));
        setNowMs(Date.now());
      }
    }, 5000);
    return () => clearInterval(id);
  }, [ligaId, realtimeOk, syncMatchRow]);

  // Traer la última incidencia de Supabase para la marquesina en vivo + Realtime
  useEffect(() => {
    if (!partidoEnVivo?.id) {
      setUltimaAccionTexto("");
      return;
    }
    let cancelado = false;
    const formatearEvento = (ev) =>
      `[${periodoCorto(ev.periodo)} ${fmtRelojNeto(segundosDeEvento(ev))}] ${String(ev.detalle || "").toUpperCase()}`;

    const fetchUltima = async () => {
      const { data } = await supabase
        .from("match_events")
        .select("detalle, segundo_neto, periodo, segundo_periodo")
        .eq("partido_id", partidoEnVivo.id)
        .order("segundo_neto", { ascending: false })
        .order("creado_en", { ascending: false })
        .limit(1);
      if (!cancelado && data && data.length > 0 && data[0]?.detalle) {
        setUltimaAccionTexto(formatearEvento(data[0]));
      } else if (!cancelado) {
        setUltimaAccionTexto(
          `PARTIDO EN CURSO · INICIO REAL ${partidoEnVivo.hora_inicio_real || "--:--"} HS · SEGUÍ EL MINUTO A MINUTO`,
        );
      }
    };
    fetchUltima();
    const poll = setInterval(fetchUltima, 30000);

    const evChannel =
      typeof supabase?.channel === "function"
        ? supabase
            .channel(`home-events-${partidoEnVivo.id}`)
            .on(
              "postgres_changes",
              {
                event: "INSERT",
                schema: "public",
                table: "match_events",
                filter: `partido_id=eq.${partidoEnVivo.id}`,
              },
              (payload) => {
                if (!cancelado && payload?.new?.detalle) {
                  setUltimaAccionTexto(formatearEvento(payload.new));
                }
              },
            )
            .subscribe()
        : null;

    return () => {
      cancelado = true;
      clearInterval(poll);
      if (evChannel) supabase.removeChannel(evChannel);
    };
  }, [partidoEnVivo?.id, partidoEnVivo?.hora_inicio_real]);

  const scoreVivoA = partidoEnVivo
    ? matchScore(db, partidoEnVivo.id, partidoEnVivo.equipo_a_id)
    : 0;
  const scoreVivoB = partidoEnVivo
    ? matchScore(db, partidoEnVivo.id, partidoEnVivo.equipo_b_id)
    : 0;

  const timerVivo = calcularEstadoTimer(partidoEnVivo, nowMs);
  const textoRelojVivo = !partidoEnVivo
    ? ""
    : timerVivo.timeoutActivo
      ? `TIEMPO MUERTO · ${fmtRelojNeto(timerVivo.timeoutRestanteSeg)}`
      : timerVivo.etapa === "HALFTIME"
        ? `ENTRETIEMPO · ${fmtRelojNeto(timerVivo.restanteSeg)}`
        : timerVivo.etapa === "WARMUP"
          ? `CALOR · ${fmtRelojNeto(timerVivo.restanteSeg)}`
          : `EN VIVO · ${timerVivo.corto} ${fmtRelojNeto(timerVivo.restanteSeg)}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      {/* CABECERA BRUTALISTA DE LIGA */}
      <div
        style={{
          borderBottom: `1px solid ${LINE_SOFT}`,
          paddingBottom: 18,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <p
            className="font-mono-tech"
            style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.16em", color: ACCENT_TEXT }}
          >
            ESTADISTIK // TELEMETRÍA OFICIAL
          </p>
          <h1
            className="font-display"
            style={{
              fontSize: "clamp(1.9rem, 4.2vw, 3.2rem)",
              fontWeight: 900,
              textTransform: "uppercase",
              lineHeight: 1.02,
              marginTop: 6,
              letterSpacing: "-0.02em",
            }}
          >
            {liga?.nombre || "TORNEO KORFBALL"}
          </h1>
        </div>
        <span
          className="font-mono-tech tabular-nums"
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: MUTED,
            border: `1px solid ${LINE}`,
            background: SURFACE,
            padding: "7px 14px",
          }}
        >
          {equiposLiga.length} EQUIPOS · {partidosLiga.length} PARTIDOS
        </span>
      </div>

      {/* BLOQUE SUPERIOR: PARTIDO EN VIVO O PRÓXIMO ENCUENTRO */}
      {partidoEnVivo ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => setView({ name: "match", matchId: partidoEnVivo.id })}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setView({ name: "match", matchId: partidoEnVivo.id });
            }
          }}
          style={{
            border: `1px solid ${LINE}`,
            background: SURFACE,
            cursor: "pointer",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px 18px",
              background: FLUOR,
              borderBottom: `1px solid ${LINE}`,
            }}
          >
            <span
              className="font-mono-tech"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 11,
                fontWeight: 900,
                color: ON_FLUOR,
                letterSpacing: "0.08em",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: 8,
                  height: 8,
                  background: ON_FLUOR,
                }}
              />
              {textoRelojVivo}
            </span>
            <span
              className="font-mono-tech"
              style={{ fontSize: 11, fontWeight: 800, color: ON_FLUOR }}
            >
              ABRIR PLANILLA →
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto 1fr",
              alignItems: "center",
              gap: 16,
              padding: "22px 20px",
            }}
          >
            <div style={{ minWidth: 0 }}>
              <span className="font-mono-tech" style={{ fontSize: 10, color: MUTED }}>
                LOCAL
              </span>
              <p
                className="font-display"
                style={{
                  fontSize: "clamp(1.05rem, 3vw, 2.2rem)",
                  fontWeight: 900,
                  textTransform: "uppercase",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: COLOR_A.text,
                  marginTop: 2,
                }}
              >
                {teamName(db, partidoEnVivo.equipo_a_id)}
              </p>
            </div>

            <div
              className="font-mono-tech tabular-nums"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                border: `1px solid ${LINE}`,
                background: INK,
                padding: "10px 20px",
              }}
            >
              <span
                style={{
                  fontSize: "clamp(2rem, 4.5vw, 3rem)",
                  fontWeight: 900,
                  color: TEXT,
                  lineHeight: 1,
                }}
              >
                {scoreVivoA}
              </span>
              <span style={{ fontSize: 18, fontWeight: 700, color: FAINT }}>:</span>
              <span
                style={{
                  fontSize: "clamp(2rem, 4.5vw, 3rem)",
                  fontWeight: 900,
                  color: TEXT,
                  lineHeight: 1,
                }}
              >
                {scoreVivoB}
              </span>
            </div>

            <div style={{ minWidth: 0, textAlign: "right" }}>
              <span className="font-mono-tech" style={{ fontSize: 10, color: MUTED }}>
                VISITANTE
              </span>
              <p
                className="font-display"
                style={{
                  fontSize: "clamp(1.05rem, 3vw, 2.2rem)",
                  fontWeight: 900,
                  textTransform: "uppercase",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: COLOR_B.text,
                  marginTop: 2,
                }}
              >
                {teamName(db, partidoEnVivo.equipo_b_id)}
              </p>
            </div>
          </div>

          <div
            className="estadistik-marquee-wrap"
            style={{
              borderTop: `1px solid ${LINE}`,
              background: MARQUEE_BG,
              padding: "9px 0",
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
            }}
          >
            <span
              className="font-mono-tech"
              style={{
                flexShrink: 0,
                background: FLUOR,
                color: ON_FLUOR,
                fontSize: 10,
                fontWeight: 900,
                padding: "2px 8px",
                marginLeft: 14,
                marginRight: 12,
                letterSpacing: "0.06em",
              }}
            >
              ÚLTIMA ACCIÓN
            </span>
            <div style={{ overflow: "hidden", flex: 1 }}>
              <div
                className="estadistik-marquee-track font-mono-tech"
                style={{ fontSize: 12, fontWeight: 700, color: MARQUEE_TEXT }}
              >
                <span style={{ paddingRight: 48 }}>
                  {ultimaAccionTexto || "SIN INCIDENCIAS REGISTRADAS TODAVÍA"} &nbsp;///&nbsp;
                </span>
                <span style={{ paddingRight: 48 }} aria-hidden="true">
                  {ultimaAccionTexto || "SIN INCIDENCIAS REGISTRADAS TODAVÍA"} &nbsp;///&nbsp;
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : proximoPartido ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => setView({ name: "match", matchId: proximoPartido.id })}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setView({ name: "match", matchId: proximoPartido.id });
            }
          }}
          style={{
            border: `1px solid ${LINE}`,
            background: SURFACE,
            padding: "18px 20px",
            cursor: "pointer",
          }}
        >
          <div
            className="font-mono-tech"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 11,
              fontWeight: 800,
              color: ORANGE,
              marginBottom: 12,
            }}
          >
            <span>PRÓXIMO ENCUENTRO PROGRAMADO</span>
            <span>
              {fmtFecha(proximoPartido.fecha)}{" "}
              {proximoPartido.hora ? `· ${proximoPartido.hora} HS` : ""}
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <span
              className="font-display"
              style={{
                fontSize: "clamp(1.05rem, 2.6vw, 1.9rem)",
                fontWeight: 900,
                textTransform: "uppercase",
                color: COLOR_A.text,
                minWidth: 0,
              }}
            >
              {teamName(db, proximoPartido.equipo_a_id)}
            </span>
            <span
              className="font-mono-tech"
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: MUTED,
                padding: "4px 12px",
                border: `1px solid ${LINE}`,
                background: INK,
                flexShrink: 0,
              }}
            >
              VS
            </span>
            <span
              className="font-display"
              style={{
                fontSize: "clamp(1.05rem, 2.6vw, 1.9rem)",
                fontWeight: 900,
                textTransform: "uppercase",
                color: COLOR_B.text,
                minWidth: 0,
                textAlign: "right",
              }}
            >
              {teamName(db, proximoPartido.equipo_b_id)}
            </span>
          </div>
          {proximoPartido.lugar && (
            <div
              className="font-mono-tech"
              style={{
                marginTop: 12,
                paddingTop: 10,
                borderTop: `1px solid ${LINE}`,
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11,
                color: MUTED,
              }}
            >
              <span>{proximoPartido.lugar}</span>
              <span style={{ color: ACCENT_TEXT, fontWeight: 800 }}>VER FICHA →</span>
            </div>
          )}
        </div>
      ) : null}

      {/* ACCESO RÁPIDO A FLYER STUDIO EN INICIO (SOLO USUARIOS HABILITADOS) */}
      {canEdit && (
        <section
          aria-label="Estudio de Flyers"
          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          style={{
            border: `1px solid ${ACCENT_LINE}`,
            background: SURFACE,
          }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles size={14} color={ACCENT_TEXT} />
              <span
                className="font-mono-tech text-[11px] font-extrabold tracking-[0.1em] uppercase"
                style={{ color: ACCENT_TEXT }}
              >
                FLYER STUDIO // PNG 9:16 · 4:5
              </span>
            </div>
            <p className="font-display mt-1 text-lg font-black tracking-tight uppercase">
              ARMÁ TU FLYER DE LA FECHA
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { preset: "tops", label: "TOPS" },
              { preset: "mvp", label: "MVP" },
              { preset: "matchday", label: "MATCHDAY" },
              { preset: "en_vivo", label: "EN VIVO" },
              { preset: "promo", label: "PROMO" },
            ].map((item) => (
              <button
                key={item.preset}
                type="button"
                onClick={() => setView({ name: "flyers", preset: item.preset })}
                className="font-mono-tech min-h-11 px-3.5 text-xs font-extrabold tracking-[0.06em] uppercase"
                style={{
                  background: ELEVATED,
                  color: TEXT,
                  border: `1px solid ${LINE}`,
                  cursor: "pointer",
                }}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setView({ name: "flyers", preset: "tops" })}
              className="font-mono-tech inline-flex min-h-11 items-center gap-1.5 px-4 text-xs font-extrabold tracking-[0.06em] uppercase"
              style={{
                background: FLUOR,
                color: ON_FLUOR,
                border: `1px solid ${FLUOR}`,
                cursor: "pointer",
              }}
            >
              <span>ABRIR</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </section>
      )}

      {/* MENÚ DE ACCESOS CINÉTICOS FLIPLINK (ANCHO COMPLETO, ALINEADO A LA IZQUIERDA) */}
      <nav
        aria-label="Navegación principal"
        style={{ marginTop: 8, borderTop: `1px solid ${LINE}` }}
      >
        <FlipLink
          num="01"
          label="PARTIDOS"
          count={partidosLiga.length}
          onClick={() => setView({ name: "matches" })}
        />
        <FlipLink num="02" label="ESTADISTICAS" onClick={() => setView({ name: "stats" })} />
        <FlipLink num="03" label="POSICIONES" onClick={() => setView({ name: "standings" })} />
        <FlipLink
          num="04"
          label="EQUIPOS"
          count={equiposLiga.length}
          onClick={() => setView({ name: "teams" })}
        />
        {canEdit && (
          <FlipLink num="05" label="FLYERS" onClick={() => setView({ name: "flyers" })} />
        )}
      </nav>

      {/* PIE DE PÁGINA */}
      <footer
        style={{
          marginTop: 12,
          paddingTop: 14,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <a
          href="https://github.com/0800toblan"
          target="_blank"
          rel="noopener noreferrer"
          title="Perfil de GitHub"
          aria-label="Copyright Estadistik — Perfil de GitHub"
          className="font-mono-tech"
          style={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: 44,
            fontSize: 11,
            color: FAINT,
            textDecoration: "none",
            letterSpacing: "0.08em",
          }}
        >
          © {new Date().getFullYear()} ESTADISTIK_SYS // v2.6
        </a>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <a
            href={DONATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Apoyar a Estadistik en Monedita"
            title="Apoyar en Monedita"
            className="font-mono-tech"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              minHeight: 44,
              border: `1px solid ${GOLD_LINE}`,
              background: GOLD_SOFT,
              padding: "5px 12px",
              fontSize: 11,
              fontWeight: 800,
              color: GOLD,
              textDecoration: "none",
            }}
          >
            <MateIcon size={15} />
            <span>APOYAR</span>
          </a>
          {onOpenPrivacy && (
            <button
              type="button"
              onClick={onOpenPrivacy}
              aria-label="Aviso de privacidad y uso de datos"
              title="Aviso de privacidad"
              className="font-mono-tech"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                minHeight: 44,
                background: "transparent",
                border: "1px solid transparent",
                padding: "5px 10px",
                fontSize: 11,
                color: FAINT,
                cursor: "pointer",
              }}
            >
              <FileText size={13} />
              <span>PRIVACIDAD</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => (canEdit && onOpenAdmin ? onOpenAdmin() : onOpenLogin?.())}
            aria-label="Acceso mesa de control"
            title={user ? "Panel de control" : "Acceso planilleros"}
            className="font-mono-tech"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              background: "transparent",
              border: `1px solid ${user ? ACCENT_LINE : "transparent"}`,
              padding: "5px 10px",
              fontSize: 11,
              color: user ? ACCENT_TEXT : FAINT,
              cursor: "pointer",
            }}
          >
            <Terminal size={13} />
            <span>{user ? "CTRL_ACTIVO" : "ACCESO_PLANILLA"}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
