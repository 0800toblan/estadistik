import { useState } from "react";
import BackBar from "../components/BackBar";
import { EmptyState } from "../components/CommonModals";
import { RED, cardStyle, labelStyle, inputStyle, btnPrimary } from "../lib/constants";
import { uid, teamsOf } from "../lib/helpers";
import { fechaISOLocal } from "../lib/formatters";

export default function NewMatchView({
  db,
  commit,
  setView,
  goBack,
  ligaId,
  isAdmin,
  isLigaOrganizer,
  setToast,
}) {
  const equipos = teamsOf(db, ligaId);
  const gestionaLiga = Boolean(isAdmin || isLigaOrganizer);
  const [equipoA, setEquipoA] = useState("");
  const [equipoB, setEquipoB] = useState("");
  const [fecha, setFecha] = useState(() => fechaISOLocal());
  const [hora, setHora] = useState("");
  const [lugar, setLugar] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    if (!equipoA || !equipoB) {
      setError("Elegí los dos equipos.");
      return;
    }
    if (equipoA === equipoB) {
      setError("El equipo local y el visitante no pueden ser el mismo.");
      return;
    }
    const match = {
      id: uid("m"),
      liga_id: ligaId,
      equipo_a_id: equipoA,
      equipo_b_id: equipoB,
      fecha,
      hora: hora || null,
      lugar: lugar || null,
      estado: "pendiente",
      periodo: 1,
      periodo_estado: "pendiente",
      periodo_base_segundos: 0,
      resultado_equipo_a: 0,
      resultado_equipo_b: 0,
    };
    commit((prev) => ({ ...prev, matches: [...prev.matches, match] }));
    setView({ name: "match", matchId: match.id });
  };

  return (
    <div style={{ maxWidth: 540 }}>
      <BackBar
        onBack={() => (goBack ? goBack({ name: "home" }) : setView({ name: "home" }))}
        title="Nuevo partido"
      />
      {equipos.length < 2 ? (
        <EmptyState
          text={
            gestionaLiga
              ? "Necesitás al menos dos equipos en esta liga para crear un partido."
              : "Esta liga aún no tiene suficientes equipos cargados. Pedile al organizador que los agregue."
          }
          action={
            gestionaLiga ? (
              <button
                type="button"
                onClick={() => setView({ name: "teams" })}
                style={{ ...btnPrimary, marginTop: 12 }}
              >
                Ir a Equipos
              </button>
            ) : null
          }
        />
      ) : (
        <div
          style={{ ...cardStyle, padding: 22, display: "flex", flexDirection: "column", gap: 16 }}
        >
          <div>
            <label style={labelStyle}>[01] Equipo local</label>
            <select value={equipoA} onChange={(e) => setEquipoA(e.target.value)} style={inputStyle}>
              <option value="">Seleccionar equipo…</option>
              {equipos.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === equipoB}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>[02] Equipo visitante</label>
            <select value={equipoB} onChange={(e) => setEquipoB(e.target.value)} style={inputStyle}>
              <option value="">Seleccionar equipo…</option>
              {equipos.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === equipoA}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={labelStyle}>[03] Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>[04] Hora (opcional)</label>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>
          <div>
            <label style={labelStyle}>[05] Sede / Lugar (opcional)</label>
            <input
              type="text"
              value={lugar}
              onChange={(e) => setLugar(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="Ej: Polideportivo Municipal"
              style={inputStyle}
            />
          </div>
          {error && (
            <p className="font-mono-tech" style={{ fontSize: 12, color: RED }}>
              [ERR] {error}
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            style={{ ...btnPrimary, width: "100%", padding: "14px 0" }}
          >
            CREAR PARTIDO Y ABRIR PLANILLA →
          </button>
        </div>
      )}
    </div>
  );
}
