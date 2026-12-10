import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Radio, Volume2, VolumeX } from "lucide-react";
import { supabase } from "../lib/supabase";
import {
  ACCENT_LINE,
  ACCENT_TEXT,
  COLOR_A,
  COLOR_B,
  FLUOR,
  GOLD,
  INK,
  LINE,
  MUTED,
  SURFACE,
  TEXT,
} from "../lib/constants";
import { fmtRelojNeto } from "../lib/formatters";
import { matchScore, teamName } from "../lib/helpers";
import { calcularEstadoTimer, esEtapaDeJuego } from "../lib/timer";

function tocarChicharra(audioCtxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.9);
  } catch {
    // Ignorar si el navegador bloquea audio sin interacción previa
  }
}

export default function TvView({
  db,
  matchId,
  syncMatchRow,
  syncStatRow,
  removeStatRow,
  clearMatchStats,
}) {
  const match = db.matches.find((m) => m.id === matchId);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [realtimeOk, setRealtimeOk] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const prevRestanteRef = useRef(null);
  const prevTimeoutRef = useRef(null);
  const audioCtxRef = useRef(null);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
      }
      audioCtxRef.current = null;
    };
  }, []);

  const timerEstado = calcularEstadoTimer(match, nowMs);

  useEffect(() => {
    setNowMs(Date.now());
    if (!match?.reloj_corriendo && !match?.timeout_activo) return;
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, [
    match?.id,
    match?.reloj_corriendo,
    match?.reloj_actualizado_en,
    match?.timeout_activo,
    match?.timeout_inicio_en,
  ]);

  // Sonido automático al llegar a 00:00 en etapa o en tiempo muerto
  useEffect(() => {
    if (!match) return;
    const prevR = prevRestanteRef.current;
    const prevT = prevTimeoutRef.current;
    if (soundOn) {
      if (prevR !== null && prevR > 0 && timerEstado.restanteSeg === 0) {
        tocarChicharra(audioCtxRef);
      }
      if (prevT !== null && prevT > 0 && timerEstado.timeoutRestanteSeg === 0) {
        tocarChicharra(audioCtxRef);
      }
    }
    prevRestanteRef.current = timerEstado.restanteSeg;
    prevTimeoutRef.current = timerEstado.timeoutRestanteSeg;
  }, [soundOn, match, timerEstado.restanteSeg, timerEstado.timeoutRestanteSeg]);

  const refrescar = useCallback(async () => {
    if (!matchId) return;
    const { data: matchRow } = await supabase
      .from("matches")
      .select("*")
      .eq("id", matchId)
      .maybeSingle();
    if (matchRow) {
      syncMatchRow?.(matchRow);
      setNowMs(Date.now());
    }
    const { data: statsRows } = await supabase.from("stats").select("*").eq("partido_id", matchId);
    if (Array.isArray(statsRows)) {
      if (statsRows.length === 0) {
        clearMatchStats?.(matchId);
      } else {
        statsRows.forEach((row) => syncStatRow?.(row));
      }
    }
  }, [matchId, syncMatchRow, syncStatRow, clearMatchStats]);

  useEffect(() => {
    if (!matchId || typeof supabase?.channel !== "function") return;
    const channel = supabase
      .channel(`tv-live-${matchId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "matches", filter: `id=eq.${matchId}` },
        (payload) => {
          if (payload?.new) {
            syncMatchRow?.(payload.new);
            setNowMs(Date.now());
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stats", filter: `partido_id=eq.${matchId}` },
        (payload) => {
          if (payload?.eventType === "DELETE" && payload?.old?.id) {
            removeStatRow?.(payload.old.id);
          } else if (payload?.new) {
            syncStatRow?.(payload.new);
          }
        },
      )
      .subscribe((status) => setRealtimeOk(status === "SUBSCRIBED"));

    const alVolver = () => {
      if (document.visibilityState === "visible") refrescar();
    };
    window.addEventListener("focus", refrescar);
    window.addEventListener("online", refrescar);
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      setRealtimeOk(false);
      window.removeEventListener("focus", refrescar);
      window.removeEventListener("online", refrescar);
      document.removeEventListener("visibilitychange", alVolver);
      supabase.removeChannel(channel);
    };
  }, [matchId, syncMatchRow, syncStatRow, removeStatRow, refrescar]);

  useEffect(() => {
    if (!matchId || realtimeOk) return;
    const id = setInterval(refrescar, 5000);
    return () => clearInterval(id);
  }, [matchId, realtimeOk, refrescar]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  if (!match) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: INK,
          color: TEXT,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        PARTIDO NO ENCONTRADO
      </div>
    );
  }

  const scoreA = matchScore(db, match.id, match.equipo_a_id);
  const scoreB = matchScore(db, match.id, match.equipo_b_id);
  const clockSeg = timerEstado.timeoutActivo
    ? timerEstado.timeoutRestanteSeg
    : timerEstado.restanteSeg;

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: INK,
        color: TEXT,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "24px 32px",
        userSelect: "none",
      }}
    >
      {/* Barra superior minimalista */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span
            className="font-mono-tech"
            style={{
              fontSize: "clamp(12px, 1.4vw, 18px)",
              fontWeight: 800,
              letterSpacing: "0.14em",
              color: ACCENT_TEXT,
              border: `1px solid ${ACCENT_LINE}`,
              padding: "6px 14px",
              background: SURFACE,
            }}
          >
            {timerEstado.timeoutActivo ? "TIEMPO MUERTO" : timerEstado.etiqueta}
          </span>
          <span
            className="font-mono-tech"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              fontWeight: 700,
              color: realtimeOk ? ACCENT_TEXT : MUTED,
            }}
          >
            <Radio size={14} /> {realtimeOk ? "EN VIVO" : "RECONECTANDO"}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            title={soundOn ? "Silenciar chicharra" : "Activar chicharra"}
            style={{
              background: SURFACE,
              color: soundOn ? ACCENT_TEXT : MUTED,
              border: `1px solid ${LINE}`,
              padding: "8px 10px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Pantalla completa (F11)"
            style={{
              background: SURFACE,
              color: TEXT,
              border: `1px solid ${LINE}`,
              padding: "8px 12px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              fontWeight: 800,
            }}
            className="font-mono-tech"
          >
            <Maximize2 size={16} /> F11
          </button>
        </div>
      </div>

      {/* Reloj gigante central */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          margin: "12px 0",
        }}
      >
        <div
          className="font-mono-tech tabular-nums"
          style={{
            fontSize: "clamp(96px, 20vw, 240px)",
            fontWeight: 900,
            lineHeight: 0.95,
            letterSpacing: "-0.04em",
            color: timerEstado.timeoutActivo ? GOLD : timerEstado.corriendo ? FLUOR : TEXT,
          }}
        >
          {fmtRelojNeto(clockSeg)}
        </div>
        {timerEstado.timeoutActivo ? (
          <div
            className="font-mono-tech"
            style={{
              marginTop: 12,
              fontSize: "clamp(16px, 2vw, 26px)",
              fontWeight: 800,
              color: GOLD,
              letterSpacing: "0.1em",
            }}
          >
            TIEMPO MUERTO
            {timerEstado.timeoutEquipoId ? ` · ${teamName(db, timerEstado.timeoutEquipoId)}` : ""}
            {` (JUEGO: ${fmtRelojNeto(timerEstado.restanteSeg)})`}
          </div>
        ) : esEtapaDeJuego(timerEstado.etapa) ? (
          <div
            className="font-mono-tech tabular-nums"
            style={{
              marginTop: 10,
              fontSize: "clamp(13px, 1.4vw, 18px)",
              fontWeight: 700,
              color: MUTED,
            }}
          >
            {timerEstado.corriendo ? "RELOJ EN MARCHA" : "RELOJ PAUSADO"} · NETO{" "}
            {fmtRelojNeto(timerEstado.transcurridoSeg)}
          </div>
        ) : null}
      </div>

      {/* Marcador de equipos */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "stretch",
          gap: 16,
        }}
      >
        <div
          style={{
            border: `2px solid ${COLOR_A.ring}`,
            background: SURFACE,
            padding: "16px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <span
            className="font-display"
            style={{
              fontSize: "clamp(20px, 3vw, 42px)",
              fontWeight: 900,
              textTransform: "uppercase",
              color: COLOR_A.text,
              lineHeight: 1.05,
            }}
          >
            {teamName(db, match.equipo_a_id)}
          </span>
          <span
            className="font-mono-tech tabular-nums"
            style={{
              fontSize: "clamp(48px, 8vw, 108px)",
              fontWeight: 900,
              color: TEXT,
              lineHeight: 1,
            }}
          >
            {scoreA}
          </span>
        </div>

        <div
          className="font-mono-tech"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "clamp(18px, 2vw, 28px)",
            fontWeight: 900,
            color: MUTED,
          }}
        >
          VS
        </div>

        <div
          style={{
            border: `2px solid ${COLOR_B.ring}`,
            background: SURFACE,
            padding: "16px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <span
            className="font-mono-tech tabular-nums"
            style={{
              fontSize: "clamp(48px, 8vw, 108px)",
              fontWeight: 900,
              color: TEXT,
              lineHeight: 1,
            }}
          >
            {scoreB}
          </span>
          <span
            className="font-display"
            style={{
              fontSize: "clamp(20px, 3vw, 42px)",
              fontWeight: 900,
              textTransform: "uppercase",
              color: COLOR_B.text,
              textAlign: "right",
              lineHeight: 1.05,
            }}
          >
            {teamName(db, match.equipo_b_id)}
          </span>
        </div>
      </div>
    </div>
  );
}
