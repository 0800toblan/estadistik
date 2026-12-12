import { useState, useMemo } from "react";
import { Calendar, Clock, MapPin, Pencil, Plus, Radio, Sparkles, Trash2 } from "lucide-react";
import BackBar from "../components/BackBar";
import { EmptyState } from "../components/CommonModals";
import { EditMatchModal, DeleteMatchModal } from "../components/MatchModals";
import {
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  COLOR_A,
  COLOR_B,
  ELEVATED,
  FLUOR,
  GOLD,
  INK,
  LINE,
  MUTED,
  ON_FLUOR,
  ORANGE,
  ORANGE_SOFT,
  RED,
  SURFACE,
  TEXT,
  btnGhost,
  btnPrimary,
  cardStyle,
} from "../lib/constants";
import { fmtFecha } from "../lib/formatters";
import { matchesOf, matchScore, teamName } from "../lib/helpers";
import { ordenarYAgruparPartidos } from "../lib/matchesList";

export function MatchCard({ db, match, featured = false, onClick, onEdit, onDelete }) {
  const scoreA = matchScore(db, match.id, match.equipo_a_id);
  const scoreB = matchScore(db, match.id, match.equipo_b_id);
  const pendiente = match.estado === "pendiente";
  const finalized = match.estado === "finalizado";
  const enVivo = !pendiente && !finalized;

  const ganoA = finalized && scoreA > scoreB;
  const ganoB = finalized && scoreB > scoreA;
  const empate = finalized && scoreA === scoreB;

  const borderColor = enVivo ? ACCENT_LINE : featured ? ACCENT_LINE : LINE;
  const topBarColor = enVivo ? FLUOR : featured ? ACCENT_LINE : "transparent";

  return (
    <article
      style={{
        ...cardStyle,
        background: featured && !finalized ? ELEVATED : SURFACE,
        border: `1px solid ${borderColor}`,
        borderTop: topBarColor !== "transparent" ? `3px solid ${topBarColor}` : `1px solid ${LINE}`,
        padding: featured && !finalized ? 18 : 16,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 12,
        transition: "border-color 0.15s ease, transform 0.15s ease",
      }}
    >
      <header
        className="font-mono-tech"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
          fontSize: 11,
          color: MUTED,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: TEXT }}>
            <Calendar size={12} color={enVivo || featured ? ACCENT_TEXT : MUTED} />
            {fmtFecha(match.fecha)}
          </span>
          {match.hora && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Clock size={12} /> {match.hora}
            </span>
          )}
          {match.ronda && (
            <span
              style={{
                padding: "2px 6px",
                fontSize: 10,
                fontWeight: 700,
                background: INK,
                border: `1px solid ${LINE}`,
                color: MUTED,
              }}
            >
              {match.fase === "copa"
                ? match.etapa || "COPA"
                : `J${String(match.ronda).padStart(2, "0")}`}
            </span>
          )}
        </div>

        <span
          className="font-mono-tech"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: "4px 10px",
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: "0.04em",
            background: finalized ? INK : pendiente ? ORANGE_SOFT : FLUOR,
            color: finalized ? MUTED : pendiente ? ORANGE : ON_FLUOR,
            border: `1px solid ${finalized ? LINE : pendiente ? ORANGE : ACCENT_LINE}`,
          }}
        >
          {enVivo && <Radio size={11} />}
          {finalized ? "FINALIZADO" : pendiente ? "POR INICIAR" : "EN VIVO"}
        </span>
      </header>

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
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <span
              className="font-display"
              style={{
                display: "block",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                fontSize: featured && !finalized ? 18 : 16,
                fontWeight: ganoB ? 600 : 800,
                color: finalized ? (ganoB ? MUTED : COLOR_A.text) : COLOR_A.text,
              }}
            >
              {teamName(db, match.equipo_a_id)}
            </span>
          </div>

          <div
            className="font-mono-tech tabular-nums"
            style={{
              flexShrink: 0,
              border: `1px solid ${enVivo ? ACCENT_LINE : LINE}`,
              background: INK,
              padding: featured && !finalized ? "7px 14px" : "6px 12px",
              fontSize: featured && !finalized ? 17 : 15,
              fontWeight: 800,
              color: empate ? GOLD : enVivo ? ACCENT_TEXT : TEXT,
              letterSpacing: "0.04em",
            }}
          >
            {pendiente ? "VS" : `${scoreA} - ${scoreB}`}
          </div>

          <div style={{ minWidth: 0, textAlign: "right" }}>
            <span
              className="font-display"
              style={{
                display: "block",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                fontSize: featured && !finalized ? 18 : 16,
                fontWeight: ganoA ? 600 : 800,
                color: finalized ? (ganoA ? MUTED : COLOR_B.text) : COLOR_B.text,
              }}
            >
              {teamName(db, match.equipo_b_id)}
            </span>
          </div>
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
            <MapPin size={12} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {match.lugar}
            </span>
          </div>
        )}
      </button>

      {(onEdit || onDelete) && (
        <footer
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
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
                minHeight: 40,
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 12px",
                fontSize: 11,
                fontWeight: 700,
                color: TEXT,
                background: INK,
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
                minHeight: 40,
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 12px",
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
        </footer>
      )}
    </article>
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

  const { gruposActivos, gruposFinalizados, totalFiltrados } = useMemo(
    () => ordenarYAgruparPartidos(partidosLiga, { filter }),
    [partidosLiga, filter],
  );

  const reabrirDesdeListado = (matchId) => {
    if (!gestionaLiga) return;
    commit((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => (m.id === matchId ? { ...m, estado: "en_curso" } : m)),
    }));
  };

  const renderMatchGrid = (lista, featured = false) => (
    <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: 12 }}>
      {lista.map((m) => {
        const puedeEditarEste = gestionaLiga || (canEdit && m.estado !== "finalizado");
        return (
          <MatchCard
            key={m.id}
            db={db}
            match={m}
            featured={featured}
            onClick={() => setView({ name: "match", matchId: m.id })}
            onEdit={puedeEditarEste ? () => setEditTarget(m) : undefined}
            onDelete={gestionaLiga ? () => setDeleteTarget(m) : undefined}
          />
        );
      })}
    </div>
  );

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
                    minHeight: 44,
                    display: "inline-flex",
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
                  minHeight: 44,
                  display: "inline-flex",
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

      <div style={{ marginBottom: 18, display: "flex", flexWrap: "wrap", gap: 8 }}>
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
              minHeight: 44,
              padding: "8px 14px",
              fontSize: 11,
              fontWeight: 800,
              textTransform: "uppercase",
              cursor: "pointer",
              background: filter === k ? FLUOR : SURFACE,
              color: filter === k ? ON_FLUOR : MUTED,
              border: `1px solid ${filter === k ? ACCENT_LINE : LINE}`,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {totalFiltrados === 0 ? (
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
                style={{ ...btnPrimary, minHeight: 44, marginTop: 12 }}
              >
                Crear primer partido
              </button>
            ) : null
          }
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          {gruposActivos.map(([fecha, lista], idx) => {
            const isNext = idx === 0;
            const hasLive = lista.some((m) => m.estado === "en_curso");
            return (
              <section key={fecha}>
                <div
                  style={{
                    marginBottom: 12,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 8,
                    paddingBottom: 8,
                    borderBottom: `1px solid ${isNext ? ACCENT_LINE : LINE}`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    {isNext && (
                      <span
                        className="font-mono-tech"
                        style={{
                          padding: "3px 8px",
                          fontSize: 10,
                          fontWeight: 800,
                          background: hasLive ? FLUOR : ACCENT_SOFT,
                          color: hasLive ? ON_FLUOR : ACCENT_TEXT,
                          border: `1px solid ${ACCENT_LINE}`,
                          letterSpacing: "0.06em",
                        }}
                      >
                        {hasLive ? "EN JUEGO" : "PRÓXIMA FECHA"}
                      </span>
                    )}
                    <h2
                      className="font-display"
                      style={{
                        margin: 0,
                        fontSize: isNext ? 18 : 15,
                        fontWeight: 900,
                        color: TEXT,
                        textTransform: "uppercase",
                      }}
                    >
                      {fecha === "Sin fecha" ? "Sin fecha programada" : fmtFecha(fecha)}
                    </h2>
                  </div>
                  <span className="font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                    {lista.length} {lista.length === 1 ? "PARTIDO" : "PARTIDOS"}
                  </span>
                </div>
                {renderMatchGrid(lista, isNext)}
              </section>
            );
          })}

          {gruposFinalizados.length > 0 && (
            <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {gruposActivos.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    paddingTop: 6,
                    borderTop: `1px dashed ${LINE}`,
                  }}
                >
                  <span
                    className="font-mono-tech"
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: MUTED,
                      letterSpacing: "0.08em",
                    }}
                  >
                    PARTIDOS FINALIZADOS
                  </span>
                </div>
              )}

              {gruposFinalizados.map(([fecha, lista]) => (
                <div key={`fin-${fecha}`}>
                  <p
                    className="font-mono-tech"
                    style={{
                      marginBottom: 10,
                      fontSize: 11,
                      fontWeight: 800,
                      color: MUTED,
                      letterSpacing: "0.08em",
                    }}
                  >
                    {fecha === "Sin fecha" ? "SIN FECHA PROGRAMADA" : fmtFecha(fecha).toUpperCase()}
                  </p>
                  {renderMatchGrid(lista, false)}
                </div>
              ))}
            </section>
          )}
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
