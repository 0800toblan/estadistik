import { useState, useMemo } from "react";
import { Modal } from "./CommonModals";
import {
  ACCENT_SOFT,
  ACCENT_TEXT,
  ELEVATED,
  GOLD,
  GOLD_SOFT,
  INK,
  LINE,
  MUTED,
  ORANGE,
  ORANGE_SOFT,
  RED,
  TEXT,
  btnDanger,
  btnGhost,
  btnPrimary,
  inputStyle,
  labelStyle,
} from "../lib/constants";
import { fmtFecha, calcularSegundosActuales } from "../lib/formatters";
import { teamsOf, matchesOf, matchScore, teamName } from "../lib/helpers";

export function EditMatchModal({ db, match, commit, onClose, onReopen, isAdmin, setToast }) {
  const equipos = teamsOf(db, match.liga_id);
  const finalized = match.estado === "finalizado";
  const tieneStats = db.stats.some((s) => s.partido_id === match.id);
  const bloquearEquipos = !isAdmin && (finalized || tieneStats);

  const [equipoA, setEquipoA] = useState(match.equipo_a_id);
  const [equipoB, setEquipoB] = useState(match.equipo_b_id);
  const [fecha, setFecha] = useState(match.fecha);
  const [hora, setHora] = useState(match.hora || "");
  const [lugar, setLugar] = useState(match.lugar || "");
  const [estado, setEstado] = useState(match.estado || "pendiente");
  const [swapMatchId, setSwapMatchId] = useState("");
  const [error, setError] = useState("");
  const cambioDeEquipos = equipoA !== match.equipo_a_id || equipoB !== match.equipo_b_id;

  // Partidos candidatos de la misma liga para intercambiar turno/horario (priorizando la misma fecha)
  const candidatosSwap = useMemo(() => {
    return matchesOf(db, match.liga_id)
      .filter((m) => m.id !== match.id)
      .sort((a, b) => {
        const mismaFechaA = a.fecha === fecha ? 0 : 1;
        const mismaFechaB = b.fecha === fecha ? 0 : 1;
        if (mismaFechaA !== mismaFechaB) return mismaFechaA - mismaFechaB;
        return `${a.fecha || ""}${a.hora || ""}`.localeCompare(`${b.fecha || ""}${b.hora || ""}`);
      });
  }, [db, match.liga_id, match.id, fecha]);

  const guardar = () => {
    if (finalized && !isAdmin) return;
    if (cambioDeEquipos && bloquearEquipos) return;
    if (!equipoA || !equipoB) {
      setError("Elegí los dos equipos.");
      return;
    }
    if (equipoA === equipoB) {
      setError("El equipo local y el visitante no pueden ser el mismo.");
      return;
    }

    const ahora = new Date();
    const hh = String(ahora.getHours()).padStart(2, "0");
    const mm = String(ahora.getMinutes()).padStart(2, "0");
    const horaReal = `${hh}:${mm}`;
    const isoAhora = ahora.toISOString();

    const targetSwap = isAdmin && swapMatchId ? db.matches.find((m) => m.id === swapMatchId) : null;
    const pasoAFinalizado = isAdmin && estado === "finalizado" && match.estado !== "finalizado";

    commit((prev) => ({
      ...prev,
      stats: (() => {
        const baseStats = cambioDeEquipos
          ? prev.stats.filter((s) => {
              if (s.partido_id !== match.id) return true;
              const p = prev.players.find((pl) => pl.id === s.jugador_id);
              return p && (p.equipo_id === equipoA || p.equipo_id === equipoB);
            })
          : prev.stats;
        return pasoAFinalizado
          ? baseStats.map((st) =>
              st.partido_id === match.id ? { ...st, en_cancha: false, zona: null } : st,
            )
          : baseStats;
      })(),
      matches: prev.matches.map((m) => {
        if (m.id === match.id) {
          const nuevaFecha = targetSwap ? targetSwap.fecha : fecha;
          const nuevaHora = targetSwap ? targetSwap.hora || null : hora || null;
          const nuevoLugar = targetSwap ? targetSwap.lugar || null : lugar || null;
          const nuevoEstado = isAdmin ? estado : m.estado;

          let ajustesReloj = {};
          if (isAdmin && nuevoEstado !== m.estado) {
            if (nuevoEstado === "en_curso") {
              ajustesReloj = {
                hora_inicio_real: m.hora_inicio_real || horaReal,
                periodo: m.periodo || 1,
                periodo_estado: "en_curso",
                periodo_base_segundos: m.periodo_base_segundos || 0,
                reloj_segundos: m.reloj_segundos || 0,
                reloj_corriendo: true,
                reloj_actualizado_en: isoAhora,
              };
            } else if (nuevoEstado === "finalizado") {
              const segFinal = calcularSegundosActuales(m);
              ajustesReloj = {
                periodo_estado: "finalizado",
                reloj_segundos: segFinal,
                reloj_corriendo: false,
                timeout_activo: false,
                timeout_equipo_id: null,
                timeout_inicio_en: null,
                timer_etapa: "FIN",
                timer_restante_seg: 0,
                resultado_equipo_a: matchScore(prev, m.id, equipoA),
                resultado_equipo_b: matchScore(prev, m.id, equipoB),
              };
            } else if (nuevoEstado === "pendiente") {
              ajustesReloj = {
                hora_inicio_real: null,
                periodo: 1,
                periodo_estado: "pendiente",
                periodo_base_segundos: 0,
                reloj_segundos: 0,
                reloj_corriendo: false,
                reloj_actualizado_en: null,
                timer_etapa: "PREVIA",
                timer_duracion_seg: 0,
                timer_restante_seg: 0,
                timer_etapas_restante: null,
                timeout_activo: false,
                timeout_equipo_id: null,
                timeout_inicio_en: null,
                timeout_restante_seg: null,
                timeout_actualizado_en: null,
                resultado_equipo_a: null,
                resultado_equipo_b: null,
              };
            }
          }

          return {
            ...m,
            equipo_a_id: equipoA,
            equipo_b_id: equipoB,
            fecha: nuevaFecha,
            hora: nuevaHora,
            lugar: nuevoLugar,
            estado: nuevoEstado,
            ...ajustesReloj,
          };
        }

        if (targetSwap && m.id === targetSwap.id) {
          return {
            ...m,
            fecha,
            hora: hora || null,
            lugar: lugar || null,
          };
        }

        return m;
      }),
    }));

    if (targetSwap && setToast) {
      setToast(
        `Turno intercambiado con ${teamName(db, targetSwap.equipo_a_id)} vs ${teamName(db, targetSwap.equipo_b_id)}.`,
      );
    }
    onClose();
  };

  return (
    <Modal onClose={onClose} wide>
      <h3
        className="font-display"
        style={{ marginBottom: 12, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
      >
        Editar partido
      </h3>
      {finalized && !isAdmin && (
        <div
          style={{
            marginBottom: 16,
            border: `1px solid ${GOLD}`,
            background: GOLD_SOFT,
            padding: "10px 12px",
          }}
        >
          <p style={{ fontSize: 13, color: GOLD }}>
            Este partido ya fue finalizado. Solo el organizador o administrador puede reabrirlo o
            modificarlo.
          </p>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {isAdmin && (
          <div>
            <label style={labelStyle}>Estado del partido</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
              {[
                ["pendiente", "POR INICIAR", ORANGE, ORANGE_SOFT],
                ["en_curso", "EN CURSO", ACCENT_TEXT, ACCENT_SOFT],
                ["finalizado", "FINALIZADO", TEXT, ELEVATED],
              ].map(([k, label, col, softBg]) => {
                const activo = estado === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setEstado(k)}
                    className="font-mono-tech"
                    style={{
                      padding: "9px 6px",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                      border: `1px solid ${activo ? col : LINE}`,
                      background: activo ? softBg : INK,
                      color: activo ? col : MUTED,
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label style={labelStyle}>Equipo local</label>
          <select
            value={equipoA}
            disabled={bloquearEquipos}
            onChange={(e) => setEquipoA(e.target.value)}
            style={inputStyle}
          >
            {equipos.map((t) => (
              <option key={t.id} value={t.id} disabled={t.id === equipoB}>
                {t.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label style={labelStyle}>Equipo visitante</label>
          <select
            value={equipoB}
            disabled={bloquearEquipos}
            onChange={(e) => setEquipoB(e.target.value)}
            style={inputStyle}
          >
            {equipos.map((t) => (
              <option key={t.id} value={t.id} disabled={t.id === equipoA}>
                {t.nombre}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <label style={labelStyle}>Fecha</label>
            <input
              type="date"
              disabled={finalized && !isAdmin}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Hora</label>
            <input
              type="time"
              disabled={finalized && !isAdmin}
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>
        <div>
          <label style={labelStyle}>Lugar / Cancha</label>
          <input
            type="text"
            disabled={finalized && !isAdmin}
            value={lugar}
            onChange={(e) => setLugar(e.target.value)}
            style={inputStyle}
          />
        </div>

        {isAdmin && candidatosSwap.length > 0 && (
          <div style={{ border: `1px solid ${LINE}`, background: INK, padding: "10px 12px" }}>
            <label style={{ ...labelStyle, color: ACCENT_TEXT }}>
              Intercambiar turno / horario con otro partido (opcional)
            </label>
            <select
              value={swapMatchId}
              onChange={(e) => setSwapMatchId(e.target.value)}
              style={{ ...inputStyle, fontSize: 12 }}
            >
              <option value="">No intercambiar (usar fecha y hora de arriba)</option>
              {candidatosSwap.map((m) => (
                <option key={m.id} value={m.id}>
                  {fmtFecha(m.fecha)} {m.hora ? `${m.hora} hs` : "Sin hora"} —{" "}
                  {teamName(db, m.equipo_a_id)} vs {teamName(db, m.equipo_b_id)}
                </option>
              ))}
            </select>
            {swapMatchId && (
              <p
                className="font-mono-tech"
                style={{ marginTop: 6, fontSize: 10, color: ACCENT_TEXT }}
              >
                Al guardar, ambos partidos intercambiarán automáticamente su fecha, hora y cancha.
              </p>
            )}
          </div>
        )}

        {cambioDeEquipos && (
          <p
            style={{ fontSize: 12, color: GOLD, border: `1px solid ${GOLD}`, padding: "8px 10px" }}
          >
            Al cambiar los equipos se borrarán las estadísticas de los equipos que salen del
            partido.
          </p>
        )}
        {error && (
          <p className="font-mono-tech" style={{ fontSize: 12, color: RED }}>
            {error}
          </p>
        )}
      </div>

      <div style={{ marginTop: 18, display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <button type="button" onClick={onClose} style={btnGhost}>
          Cancelar
        </button>
        {(!finalized || isAdmin) && (
          <button type="button" onClick={guardar} style={btnPrimary}>
            Guardar cambios
          </button>
        )}
      </div>
    </Modal>
  );
}

export function DeleteMatchModal({ db, match, commit, onClose, afterDelete }) {
  const borrar = () => {
    commit((prev) => ({
      ...prev,
      matches: prev.matches.filter((m) => m.id !== match.id),
      stats: prev.stats.filter((s) => s.partido_id !== match.id),
    }));
    onClose();
    if (afterDelete) afterDelete();
  };
  return (
    <Modal onClose={onClose}>
      <h3
        className="font-display"
        style={{ marginBottom: 8, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
      >
        ¿Borrar partido?
      </h3>
      <p style={{ marginBottom: 20, fontSize: 14, color: MUTED }}>
        Se eliminará{" "}
        <strong style={{ color: TEXT }}>
          {teamName(db, match.equipo_a_id)} vs {teamName(db, match.equipo_b_id)}
        </strong>{" "}
        del {fmtFecha(match.fecha)} con todas sus estadísticas.
      </p>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <button type="button" onClick={onClose} style={btnGhost}>
          Cancelar
        </button>
        <button type="button" onClick={borrar} style={btnDanger}>
          Borrar partido
        </button>
      </div>
    </Modal>
  );
}
