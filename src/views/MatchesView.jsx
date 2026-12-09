import { useState, useMemo } from "react";
import { Calendar, MapPin, Pencil, Trash2, Sparkles, Plus } from "lucide-react";
import BackBar from "../components/BackBar";
import { EmptyState } from "../components/CommonModals";
import { EditMatchModal, DeleteMatchModal } from "../components/MatchModals";
import {
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  COLOR_A,
  COLOR_B,
  FLUOR,
  TEXT,
  MUTED,
  LINE,
  INK,
  SURFACE,
  ELEVATED,
  RED,
  ORANGE,
  ORANGE_SOFT,
  cardStyle,
  btnPrimary,
  btnGhost,
} from "../lib/constants";
import { fmtFecha } from "../lib/formatters";
import { matchesOf, matchScore, teamName } from "../lib/helpers";

export function MatchCard({ db, match, onClick, onEdit, onDelete }) {
  const scoreA = matchScore(db, match.id, match.equipo_a_id);
  const scoreB = matchScore(db, match.id, match.equipo_b_id);
  const pendiente = match.estado === "pendiente";
  const finalized = match.estado === "finalizado";

  return (
    <div style={{ ...cardStyle, padding: 16 }}>
      <div
        className="font-mono-tech"
        style={{
          marginBottom: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 11,
          color: MUTED,
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <Calendar size={12} /> {fmtFecha(match.fecha)} {match.hora ? `· ${match.hora}` : ""}
        </span>
        <span
          className="font-mono-tech"
          style={{
            padding: "4px 10px",
            fontSize: 11,
            fontWeight: 700,
            background: finalized ? SURFACE : pendiente ? ORANGE_SOFT : ACCENT_SOFT,
            color: finalized ? MUTED : pendiente ? ORANGE : ACCENT_TEXT,
            border: `1px solid ${finalized ? LINE : pendiente ? ORANGE : ACCENT_LINE}`,
          }}
        >
          {finalized ? "FINALIZADO" : pendiente ? "POR INICIAR" : "EN CURSO"}
        </span>
      </div>
      <button
        type="button"
        onClick={onClick}
        style={{
          display: "block",
          width: "100%",
          textAlign: "left",
          background: "transparent",
          border: "none",
          padding: 0,
          cursor: "pointer",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <span
            className="font-display"
            style={{
              flex: 1,
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: 16,
              fontWeight: 800,
              color: COLOR_A.text,
            }}
          >
            {teamName(db, match.equipo_a_id)}
          </span>
          <span
            className="font-mono-tech tabular-nums"
            style={{
              flexShrink: 0,
              border: `1px solid ${LINE}`,
              background: INK,
              padding: "5px 12px",
              fontSize: 15,
              fontWeight: 800,
              color: TEXT,
            }}
          >
            {scoreA} - {scoreB}
          </span>
          <span
            className="font-display"
            style={{
              flex: 1,
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              textAlign: "right",
              fontSize: 16,
              fontWeight: 800,
              color: COLOR_B.text,
            }}
          >
            {teamName(db, match.equipo_b_id)}
          </span>
        </div>
        {match.lugar && (
          <div
            className="font-mono-tech"
            style={{
              marginTop: 10,
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: 11,
              color: MUTED,
            }}
          >
            <MapPin size={12} /> {match.lugar}
          </div>
        )}
      </button>
      {(onEdit || onDelete) && (
        <div
          style={{
            marginTop: 12,
            display: "flex",
            gap: 8,
            borderTop: `1px solid ${LINE}`,
            paddingTop: 10,
          }}
        >
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="font-mono-tech"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "6px 10px",
                fontSize: 11,
                fontWeight: 700,
                color: TEXT,
                background: ELEVATED,
                border: `1px solid ${LINE}`,
                cursor: "pointer",
              }}
            >
              <Pencil size={13} /> EDITAR
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="font-mono-tech"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "6px 10px",
                fontSize: 11,
                fontWeight: 700,
                background: "transparent",
                color: RED,
                border: `1px solid ${LINE}`,
                cursor: "pointer",
              }}
            >
              <Trash2 size={13} /> BORRAR
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function MatchesView({
  db,
  commit,
  setView,
  goBack,
  ligaId,
  canEdit,
  isAdmin,
  isLigaOrganizer,
  setToast,
}) {
  const [filter, setFilter] = useState("todos");
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const gestionaLiga = Boolean(isAdmin || isLigaOrganizer);
  const partidosLiga = useMemo(() => matchesOf(db, ligaId), [db, ligaId]);

  const filtrados = useMemo(() => {
    return partidosLiga
      .filter((m) => (filter === "todos" ? true : m.estado === filter))
      .sort((a, b) =>
        `${a.fecha || "9999-99-99"}${a.hora || "99:99"}`.localeCompare(
          `${b.fecha || "9999-99-99"}${b.hora || "99:99"}`,
        ),
      );
  }, [partidosLiga, filter]);

  const porFecha = useMemo(() => {
    const map = new Map();
    for (const m of filtrados) {
      const k = m.fecha || "Sin fecha";
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(m);
    }
    for (const lista of map.values()) {
      lista.sort((a, b) => (a.hora || "99:99").localeCompare(b.hora || "99:99"));
    }
    return Array.from(map.entries());
  }, [filtrados]);

  const reabrirDesdeListado = (matchId) => {
    if (!gestionaLiga) return;
    commit((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => (m.id === matchId ? { ...m, estado: "en_curso" } : m)),
    }));
  };

  return (
    <div>
      <BackBar
        onBack={() => (goBack ? goBack({ name: "home" }) : setView({ name: "home" }))}
        title="Partidos"
        right={
          canEdit && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {gestionaLiga && (
                <button
                  type="button"
                  onClick={() => setView({ name: "fixture" })}
                  style={{
                    ...btnGhost,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 12px",
                  }}
                >
                  <Sparkles size={14} /> GENERAR FIXTURE
                </button>
              )}
              <button
                type="button"
                onClick={() => setView({ name: "new" })}
                style={{
                  ...btnPrimary,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 14px",
                }}
              >
                <Plus size={15} /> NUEVO PARTIDO
              </button>
            </div>
          )
        }
      />

      <div style={{ marginBottom: 16, display: "flex", flexWrap: "wrap", gap: 6 }}>
        {[
          ["todos", "Todos"],
          ["en_curso", "En curso"],
          ["pendiente", "Por iniciar"],
          ["finalizado", "Finalizados"],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className="font-mono-tech"
            style={{
              padding: "7px 12px",
              fontSize: 11,
              fontWeight: 700,
              textTransform: "uppercase",
              cursor: "pointer",
              background: filter === k ? FLUOR : SURFACE,
              color: filter === k ? INK : MUTED,
              border: `1px solid ${filter === k ? FLUOR : LINE}`,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {porFecha.length === 0 ? (
        <EmptyState
          text={
            filter === "todos"
              ? "No hay partidos cargados en esta liga."
              : "No hay partidos para el filtro seleccionado."
          }
          action={
            canEdit && filter === "todos" ? (
              <button
                type="button"
                onClick={() => setView({ name: "new" })}
                style={{ ...btnPrimary, marginTop: 12 }}
              >
                Crear primer partido
              </button>
            ) : null
          }
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {porFecha.map(([fecha, lista]) => (
            <div key={fecha}>
              <p
                className="font-mono-tech"
                style={{
                  marginBottom: 8,
                  fontSize: 11,
                  fontWeight: 800,
                  color: MUTED,
                  letterSpacing: "0.08em",
                }}
              >
                {fecha === "Sin fecha" ? "SIN FECHA PROGRAMADA" : fmtFecha(fecha).toUpperCase()}
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {lista.map((m) => {
                  const puedeEditarEste = gestionaLiga || (canEdit && m.estado !== "finalizado");
                  return (
                    <MatchCard
                      key={m.id}
                      db={db}
                      match={m}
                      onClick={() => setView({ name: "match", matchId: m.id })}
                      onEdit={puedeEditarEste ? () => setEditTarget(m) : undefined}
                      onDelete={gestionaLiga ? () => setDeleteTarget(m) : undefined}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {editTarget && (
        <EditMatchModal
          db={db}
          match={db.matches.find((m) => m.id === editTarget.id) || editTarget}
          commit={commit}
          onClose={() => setEditTarget(null)}
          onReopen={() => reabrirDesdeListado(editTarget.id)}
          isAdmin={gestionaLiga}
          setToast={setToast}
        />
      )}

      {deleteTarget && (
        <DeleteMatchModal
          db={db}
          match={deleteTarget}
          commit={commit}
          onClose={() => setDeleteTarget(null)}
          afterDelete={() => setToast("Partido eliminado.")}
        />
      )}
    </div>
  );
}
