import { useMemo, useState, useEffect } from "react";
import { ChevronRight, FileText, Terminal } from "lucide-react";
import { supabase } from "../lib/supabase";
import {
  COLOR_A,
  COLOR_B,
  FLUOR,
  FAINT,
  TEXT,
  MUTED,
  LINE,
  INK,
  SURFACE,
  ORANGE,
  SEGUNDOS_POR_TIEMPO,
} from "../lib/constants";
import { fmtFecha, fmtRelojNeto, calcularSegundosActuales } from "../lib/formatters";
import { matchesOf, teamsOf, teamName, matchScore } from "../lib/helpers";
import { estadoPeriodo, periodoCorto, segundosDeEvento, segundosDelPeriodo } from "../lib/clock";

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
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, minWidth: 0 }}>
        <span
          className="font-mono-tech tabular-nums"
          style={{ fontSize: 11, fontWeight: 700, color: FLUOR, flexShrink: 0 }}
        >
          [{num}]
        </span>
        <span
          className="flip-link-stack font-display"
          style={{
            fontSize: "clamp(2rem, 6vw, 4.2rem)",
            fontWeight: 900,
            letterSpacing: "-0.03em",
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
        <ChevronRight size={20} color={FLUOR} />
      </div>
    </div>
  );
}

export default function HomeView({
  db,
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

  const [relojVivo, setRelojVivo] = useState(() => calcularSegundosActuales(partidoEnVivo));
  const [ultimaAccionTexto, setUltimaAccionTexto] = useState("");
  const [tapCount, setTapCount] = useState(0);

  // Tick local del cronómetro neto del partido en curso
  useEffect(() => {
    setRelojVivo(calcularSegundosActuales(partidoEnVivo));
    if (!partidoEnVivo?.reloj_corriendo) return;
    const id = setInterval(() => {
      setRelojVivo(calcularSegundosActuales(partidoEnVivo));
    }, 1000);
    return () => clearInterval(id);
  }, [
    partidoEnVivo?.id,
    partidoEnVivo?.reloj_corriendo,
    partidoEnVivo?.reloj_segundos,
    partidoEnVivo?.reloj_actualizado_en,
    partidoEnVivo?.periodo,
    partidoEnVivo?.periodo_base_segundos,
    partidoEnVivo?.periodo_estado,
  ]);

  // Traer la última incidencia de Supabase para la marquesina en vivo (auto-refresh cada 30s)
  useEffect(() => {
    if (!partidoEnVivo?.id) {
      setUltimaAccionTexto("");
      return;
    }
    let cancelado = false;
    const fetchUltima = async () => {
      const { data } = await supabase
        .from("match_events")
        .select("detalle, segundo_neto, periodo, segundo_periodo")
        .eq("partido_id", partidoEnVivo.id)
        .order("segundo_neto", { ascending: false })
        .order("creado_en", { ascending: false })
        .limit(1);
      if (!cancelado && data && data.length > 0) {
        const ev = data[0];
        setUltimaAccionTexto(
          `[${periodoCorto(ev.periodo)} ${fmtRelojNeto(segundosDeEvento(ev))}] ${ev.detalle.toUpperCase()}`,
        );
      } else if (!cancelado) {
        setUltimaAccionTexto(
          `PARTIDO EN CURSO · INICIO REAL ${partidoEnVivo.hora_inicio_real || "--:--"} HS · SEGUÍ EL MINUTO A MINUTO`,
        );
      }
    };
    fetchUltima();
    const poll = setInterval(fetchUltima, 30000);
    return () => {
      cancelado = true;
      clearInterval(poll);
    };
  }, [partidoEnVivo?.id, partidoEnVivo?.hora_inicio_real]);

  const scoreVivoA = partidoEnVivo
    ? matchScore(db, partidoEnVivo.id, partidoEnVivo.equipo_a_id)
    : 0;
  const scoreVivoB = partidoEnVivo
    ? matchScore(db, partidoEnVivo.id, partidoEnVivo.equipo_b_id)
    : 0;

  const periodoVivo = Number(partidoEnVivo?.periodo) || 1;
  const estadoVivo = estadoPeriodo(partidoEnVivo);
  const relojPeriodoVivo = Math.min(
    SEGUNDOS_POR_TIEMPO,
    segundosDelPeriodo(partidoEnVivo, relojVivo),
  );
  const textoRelojVivo = !partidoEnVivo
    ? ""
    : estadoVivo === "pendiente"
      ? `${periodoCorto(periodoVivo)} · POR INICIAR`
      : estadoVivo === "finalizado" && periodoVivo === 1
        ? `ENTRETIEMPO · ${fmtRelojNeto(relojPeriodoVivo)}`
        : `EN VIVO · ${periodoCorto(periodoVivo)} ${fmtRelojNeto(relojPeriodoVivo)}`;

  const handleSecretAccess = () => {
    const next = tapCount + 1;
    if (next >= 2) {
      setTapCount(0);
      if (canEdit && onOpenAdmin) {
        onOpenAdmin();
      } else if (onOpenLogin) {
        onOpenLogin();
      }
    } else {
      setTapCount(next);
      setTimeout(() => setTapCount(0), 1400);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      {/* CABECERA BRUTALISTA DE LIGA */}
      <div
        style={{
          borderBottom: `1px solid ${LINE}`,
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
            style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.16em", color: FLUOR }}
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
            border: `1px solid ${FLUOR}`,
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
              background: `${FLUOR}18`,
              borderBottom: `1px solid ${FLUOR}40`,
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
                color: FLUOR,
                letterSpacing: "0.08em",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: 8,
                  height: 8,
                  background: FLUOR,
                  boxShadow: `0 0 8px ${FLUOR}`,
                }}
              />
              {textoRelojVivo}
            </span>
            <span
              className="font-mono-tech"
              style={{ fontSize: 11, fontWeight: 800, color: FLUOR }}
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
                  fontSize: "clamp(1.3rem, 3.2vw, 2.2rem)",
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
                  color: "white",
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
                  color: "white",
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
                  fontSize: "clamp(1.3rem, 3.2vw, 2.2rem)",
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
              background: INK,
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
                color: INK,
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
                style={{ fontSize: 12, fontWeight: 700, color: TEXT }}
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
                fontSize: "clamp(1.25rem, 2.6vw, 1.9rem)",
                fontWeight: 900,
                textTransform: "uppercase",
                color: COLOR_A.text,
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
              }}
            >
              VS
            </span>
            <span
              className="font-display"
              style={{
                fontSize: "clamp(1.25rem, 2.6vw, 1.9rem)",
                fontWeight: 900,
                textTransform: "uppercase",
                color: COLOR_B.text,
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
              <span style={{ color: FLUOR, fontWeight: 800 }}>VER FICHA →</span>
            </div>
          )}
        </div>
      ) : null}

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
      </nav>

      {/* PIE DE PÁGINA CON ACCESO CAMUFLADO PARA ORGANIZADORES / PLANILLEROS */}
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
        <button
          type="button"
          onClick={handleSecretAccess}
          title="Mesa de control"
          className="font-mono-tech"
          style={{
            background: "transparent",
            border: "none",
            padding: 0,
            fontSize: 11,
            color: tapCount > 0 ? FLUOR : FAINT,
            cursor: "pointer",
            letterSpacing: "0.08em",
          }}
        >
          {tapCount > 0 ? "[TOQUE DE NUEVO PARA ACCESO CONTROL]" : "v2.6 // ESTADISTIK_SYS"}
        </button>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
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
              border: `1px solid ${user ? `${FLUOR}55` : "transparent"}`,
              padding: "5px 10px",
              fontSize: 11,
              color: user ? FLUOR : FAINT,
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
