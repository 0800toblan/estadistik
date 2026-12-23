import { useState, useMemo } from "react";
import {
  ArrowRight,
  Calendar,
  Clock,
  LayoutGrid,
  List,
  MapPin,
  Pencil,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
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
  inputStyle,
} from "../lib/constants";
import { fmtFecha, verNombre } from "../lib/formatters";
import { TOP_CATEGORIES, calcularTopEstadisticas } from "../lib/flyers";
import { matchesOf, matchScore, teamName, teamsOf } from "../lib/helpers";
import { etiquetaFechaRelativa, ordenarYAgruparPartidos } from "../lib/matchesList";

export function MatchCard({ db, match, featured = false, onClick, onEdit, onDelete }) {
  const scoreA = matchScore(db, match.id, match.equipo_a_id);
  const scoreB = matchScore(db, match.id, match.equipo_b_id);
  const pendiente = match.estado === "pendiente";
  const enRevision = match.estado === "en_revision";
  const finalized = match.estado === "finalizado";
  const enVivo = match.estado === "en_curso";
  const relLabel = !finalized ? etiquetaFechaRelativa(match.fecha) : null;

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
          {relLabel && (
            <span
              style={{
                padding: "2px 6px",
                fontSize: 10,
                fontWeight: 800,
                background: ACCENT_SOFT,
                color: ACCENT_TEXT,
                border: `1px solid ${ACCENT_LINE}`,
              }}
            >
              {relLabel}
            </span>
          )}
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
            background: finalized ? INK : pendiente || enRevision ? ORANGE_SOFT : FLUOR,
            color: finalized ? MUTED : pendiente || enRevision ? ORANGE : ON_FLUOR,
            border: `1px solid ${finalized ? LINE : pendiente || enRevision ? ORANGE : ACCENT_LINE}`,
          }}
        >
          {enVivo && <Radio size={11} />}
          {finalized
            ? "FINALIZADO"
            : enRevision
              ? "EN REVISIÓN"
              : pendiente
                ? "POR INICIAR"
                : "EN VIVO"}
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

function HeroSpotlight({ db, match, canEdit, onClick }) {
  const scoreA = matchScore(db, match.id, match.equipo_a_id);
  const scoreB = matchScore(db, match.id, match.equipo_b_id);
  const enVivo = match.estado === "en_curso";
  const relLabel = etiquetaFechaRelativa(match.fecha);

  return (
    <article
      style={{
        ...cardStyle,
        background: ELEVATED,
        border: `1px solid ${ACCENT_LINE}`,
        borderTop: `4px solid ${FLUOR}`,
        padding: 20,
        marginBottom: 22,
      }}
    >
      <div
        className="font-mono-tech"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 14,
          fontSize: 11,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "4px 10px",
              fontWeight: 800,
              background: enVivo ? FLUOR : ACCENT_SOFT,
              color: enVivo ? ON_FLUOR : ACCENT_TEXT,
              border: `1px solid ${ACCENT_LINE}`,
            }}
          >
            {enVivo && <Radio size={11} />}
            {enVivo ? "PARTIDO EN VIVO" : "PRÓXIMO PARTIDO"}
          </span>
          {relLabel && (
            <span
              style={{
                padding: "4px 8px",
                fontWeight: 800,
                background: INK,
                color: ACCENT_TEXT,
                border: `1px solid ${ACCENT_LINE}`,
              }}
            >
              {relLabel}
            </span>
          )}
          <span style={{ color: TEXT, fontWeight: 700 }}>
            {fmtFecha(match.fecha)}
            {match.hora ? ` · ${match.hora}` : ""}
          </span>
        </div>
        {match.lugar && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: MUTED }}>
            <MapPin size={12} /> {match.lugar}
          </span>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
          alignItems: "center",
          gap: 14,
          marginBottom: 14,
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
              fontSize: 20,
              fontWeight: 900,
              color: COLOR_A.text,
            }}
          >
            {teamName(db, match.equipo_a_id)}
          </span>
        </div>

        <div
          className="font-mono-tech tabular-nums"
          style={{
            background: INK,
            border: `1px solid ${ACCENT_LINE}`,
            padding: "8px 18px",
            fontSize: 20,
            fontWeight: 900,
            color: enVivo ? ACCENT_TEXT : TEXT,
          }}
        >
          {enVivo ? `${scoreA} - ${scoreB}` : "VS"}
        </div>

        <div style={{ minWidth: 0, textAlign: "right" }}>
          <span
            className="font-display"
            style={{
              display: "block",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: 20,
              fontWeight: 900,
              color: COLOR_B.text,
            }}
          >
            {teamName(db, match.equipo_b_id)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onClick}
        style={{
          ...btnPrimary,
          minHeight: 44,
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        {enVivo
          ? canEdit
            ? "IR A PLANILLA EN VIVO"
            : "VER EN VIVO"
          : canEdit
            ? "ABRIR PLANILLA"
            : "VER DETALLE"}
        <ArrowRight size={14} />
      </button>
    </article>
  );
}

function TopsMarquee({ db, ligaId, onOpenStats }) {
  const items = useMemo(() => {
    const keys = ["puntos", "asistencias", "rebotes", "robos", "efectividad", "valoracion"];
    return keys
      .map((key) => {
        const cat = TOP_CATEGORIES[key];
        const leader = calcularTopEstadisticas(db, ligaId, {
          categoria: key,
          limite: 1,
        })[0];
        if (!cat || !leader) return null;
        return {
          key,
          titulo: cat.titulo,
          unit: cat.unit,
          nombre: verNombre(leader.player?.nombre),
          equipo: leader.team?.nombre || "",
          valor: leader.displayValue ?? leader.valor ?? 0,
        };
      })
      .filter(Boolean);
  }, [db, ligaId]);

  if (items.length === 0) return null;

  const renderStrip = (prefix) =>
    items.map((item) => (
      <span
        key={`${prefix}-${item.key}`}
        className="font-mono-tech"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          whiteSpace: "nowrap",
          fontSize: 11,
        }}
      >
        <span
          style={{
            padding: "2px 6px",
            fontSize: 10,
            fontWeight: 800,
            background: ACCENT_SOFT,
            color: ACCENT_TEXT,
            border: `1px solid ${ACCENT_LINE}`,
          }}
        >
          {item.titulo}
        </span>
        <strong style={{ color: TEXT }}>{item.nombre}</strong>
        {item.equipo && <span style={{ color: MUTED }}>({item.equipo})</span>}
        <span style={{ color: ACCENT_TEXT, fontWeight: 800 }}>
          {item.valor} {item.unit}
        </span>
      </span>
    ));

  return (
    <button
      type="button"
      onClick={onOpenStats}
      title="Ver estadísticas completas"
      style={{
        width: "100%",
        marginBottom: 22,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 12px",
        background: SURFACE,
        border: `1px solid ${LINE}`,
        borderLeft: `3px solid ${FLUOR}`,
        textAlign: "left",
        cursor: "pointer",
      }}
    >
      <span
        className="font-mono-tech"
        style={{
          flexShrink: 0,
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          padding: "4px 8px",
          fontSize: 10,
          fontWeight: 800,
          background: FLUOR,
          color: ON_FLUOR,
        }}
      >
        <Trophy size={11} /> TOPS
      </span>
      <div className="tops-marquee-viewport" style={{ flex: 1, minWidth: 0 }}>
        <div className="tops-marquee-track">
          <div className="tops-marquee-strip">{renderStrip("a")}</div>
          <div className="tops-marquee-strip" aria-hidden="true">
            {renderStrip("b")}
          </div>
        </div>
      </div>
    </button>
  );
}

function CompactMatchRow({ db, match, onClick, onEdit, onDelete }) {
  const scoreA = matchScore(db, match.id, match.equipo_a_id);
  const scoreB = matchScore(db, match.id, match.equipo_b_id);
  const pendiente = match.estado === "pendiente";
  const enRevision = match.estado === "en_revision";
  const finalized = match.estado === "finalizado";
  const enVivo = match.estado === "en_curso";

  return (
    <div
      style={{
        border: `1px solid ${enVivo ? ACCENT_LINE : LINE}`,
        background: enVivo ? ELEVATED : SURFACE,
        padding: "10px 12px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 10,
      }}
    >
      <button
        type="button"
        onClick={onClick}
        style={{
          flex: "1 1 260px",
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
          background: "transparent",
          border: "none",
          padding: 0,
          textAlign: "left",
          cursor: "pointer",
        }}
      >
        <div
          className="font-mono-tech"
          style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: MUTED }}
        >
          <span>{match.hora || "—"}</span>
          {match.ronda && (
            <span
              style={{
                padding: "2px 6px",
                background: INK,
                border: `1px solid ${LINE}`,
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              {match.fase === "copa"
                ? match.etapa || "COPA"
                : `J${String(match.ronda).padStart(2, "0")}`}
            </span>
          )}
        </div>

        <div
          style={{
            flex: 1,
            minWidth: 180,
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            className="font-display"
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: 14,
              fontWeight: 800,
              color: COLOR_A.text,
            }}
          >
            {teamName(db, match.equipo_a_id)}
          </span>
          <span
            className="font-mono-tech tabular-nums"
            style={{
              padding: "3px 8px",
              fontSize: 12,
              fontWeight: 800,
              background: INK,
              border: `1px solid ${enVivo ? ACCENT_LINE : LINE}`,
              color: enVivo ? ACCENT_TEXT : TEXT,
            }}
          >
            {pendiente ? "VS" : `${scoreA}-${scoreB}`}
          </span>
          <span
            className="font-display"
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              textAlign: "right",
              fontSize: 14,
              fontWeight: 800,
              color: COLOR_B.text,
            }}
          >
            {teamName(db, match.equipo_b_id)}
          </span>
        </div>

        <span
          className="font-mono-tech"
          style={{
            padding: "3px 8px",
            fontSize: 10,
            fontWeight: 800,
            background: finalized ? INK : pendiente || enRevision ? ORANGE_SOFT : FLUOR,
            color: finalized ? MUTED : pendiente || enRevision ? ORANGE : ON_FLUOR,
            border: `1px solid ${finalized ? LINE : pendiente || enRevision ? ORANGE : ACCENT_LINE}`,
          }}
        >
          {finalized ? "FIN" : enRevision ? "REV" : pendiente ? "PEND" : "VIVO"}
        </span>
      </button>

      {(onEdit || onDelete) && (
        <div style={{ display: "flex", gap: 6 }}>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label="Editar partido"
              style={{
                minHeight: 36,
                minWidth: 36,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                background: INK,
                border: `1px solid ${LINE}`,
                color: TEXT,
                cursor: "pointer",
              }}
            >
              <Pencil size={13} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Borrar partido"
              style={{
                minHeight: 36,
                minWidth: 36,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                background: "transparent",
                border: `1px solid ${LINE}`,
                color: RED,
                cursor: "pointer",
              }}
            >
              <Trash2 size={13} />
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
  onTrackInteraction,
}) {
  const [filter, setFilter] = useState("todos");
  const [teamFilter, setTeamFilter] = useState("");
  const [layoutMode, setLayoutMode] = useState("cards"); // "cards" | "compact"
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const gestionaLiga = Boolean(isAdmin || isLigaOrganizer);
  const partidosLiga = useMemo(() => matchesOf(db, ligaId), [db, ligaId]);
  const equiposLiga = useMemo(() => teamsOf(db, ligaId), [db, ligaId]);

  const { gruposActivos, gruposFinalizados, totalFiltrados, counts } = useMemo(
    () => ordenarYAgruparPartidos(partidosLiga, { filter, teamId: teamFilter }),
    [partidosLiga, filter, teamFilter],
  );

  const heroMatch = filter === "todos" && gruposActivos.length > 0 ? gruposActivos[0][1][0] : null;

  const reabrirDesdeListado = (matchId) => {
    if (!gestionaLiga) return;
    commit((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === matchId
          ? {
              ...m,
              estado: "en_revision",
              periodo_estado: m.periodo_estado === "finalizado" ? "en_curso" : m.periodo_estado,
            }
          : m,
      ),
    }));
  };

  const getGridClass = (count) => {
    if (count <= 1) return "grid grid-cols-1";
    if (count % 3 === 0) return "grid grid-cols-1 md:grid-cols-3";
    return "grid grid-cols-1 md:grid-cols-2";
  };

  const getJornadaTitle = (fecha, lista) => {
    const rondas = Array.from(new Set(lista.map((m) => m.ronda).filter(Boolean)));
    if (rondas.length === 1) {
      const esCopa = lista.every((m) => m.fase === "copa");
      if (esCopa)
        return lista[0].etapa ? `COPA · ${lista[0].etapa}` : `COPA · JORNADA ${rondas[0]}`;
      return `JORNADA ${String(rondas[0]).padStart(2, "0")}`;
    }
    return fecha === "Sin fecha" ? "SIN FECHA PROGRAMADA" : fmtFecha(fecha).toUpperCase();
  };

  const renderMatchList = (lista, featured = false) => {
    if (layoutMode === "compact") {
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {lista.map((m) => {
            const puedeEditarEste = gestionaLiga || (canEdit && m.estado !== "finalizado");
            return (
              <CompactMatchRow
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
      );
    }

    return (
      <div className={getGridClass(lista.length)} style={{ gap: 12 }}>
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

      <div
        style={{
          marginBottom: 18,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {[
            ["todos", "Todos", counts.todos],
            ["en_curso", "En curso", counts.en_curso],
            ["pendiente", "Por iniciar", counts.pendiente],
            ["finalizado", "Finalizados", counts.finalizado],
          ].map(([k, label, count]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setFilter(k);
                onTrackInteraction?.();
              }}
              className="font-mono-tech"
              style={{
                minHeight: 44,
                padding: "8px 12px",
                fontSize: 11,
                fontWeight: 800,
                textTransform: "uppercase",
                cursor: "pointer",
                background: filter === k ? FLUOR : SURFACE,
                color: filter === k ? ON_FLUOR : MUTED,
                border: `1px solid ${filter === k ? ACCENT_LINE : LINE}`,
              }}
            >
              {label} ({count})
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {equiposLiga.length > 0 && (
            <select
              value={teamFilter}
              onChange={(e) => {
                setTeamFilter(e.target.value);
                onTrackInteraction?.();
              }}
              aria-label="Filtrar por equipo"
              style={{
                ...inputStyle,
                width: "auto",
                minWidth: 180,
                minHeight: 44,
                fontSize: 16,
                padding: "6px 12px",
              }}
            >
              <option value="">Todos los equipos</option>
              {equiposLiga.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          )}

          <div
            role="group"
            aria-label="Modo de vista"
            style={{ display: "inline-flex", border: `1px solid ${LINE}` }}
          >
            <button
              type="button"
              onClick={() => {
                setLayoutMode("cards");
                onTrackInteraction?.();
              }}
              title="Vista en tarjetas"
              aria-label="Vista en tarjetas"
              style={{
                minHeight: 44,
                minWidth: 44,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                border: "none",
                background: layoutMode === "cards" ? FLUOR : SURFACE,
                color: layoutMode === "cards" ? ON_FLUOR : MUTED,
                cursor: "pointer",
              }}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setLayoutMode("compact");
                onTrackInteraction?.();
              }}
              title="Vista compacta"
              aria-label="Vista compacta"
              style={{
                minHeight: 44,
                minWidth: 44,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                border: "none",
                borderLeft: `1px solid ${LINE}`,
                background: layoutMode === "compact" ? FLUOR : SURFACE,
                color: layoutMode === "compact" ? ON_FLUOR : MUTED,
                cursor: "pointer",
              }}
            >
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      {heroMatch && (
        <HeroSpotlight
          db={db}
          match={heroMatch}
          canEdit={canEdit}
          onClick={() => setView({ name: "match", matchId: heroMatch.id })}
        />
      )}

      <TopsMarquee db={db} ligaId={ligaId} onOpenStats={() => setView({ name: "stats" })} />

      {totalFiltrados === 0 ? (
        <EmptyState
          text={
            filter === "todos" && !teamFilter
              ? "No hay partidos cargados en esta liga."
              : "No hay partidos para los filtros seleccionados."
          }
          action={
            canEdit && filter === "todos" && !teamFilter ? (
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
            const relLabel = etiquetaFechaRelativa(fecha);
            return (
              <section key={fecha}>
                <div
                  style={{
                    marginBottom: 14,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                    gap: 6,
                    paddingBottom: 10,
                    borderBottom: `1px solid ${isNext ? ACCENT_LINE : LINE}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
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
                    {relLabel && (
                      <span
                        className="font-mono-tech"
                        style={{
                          padding: "3px 7px",
                          fontSize: 10,
                          fontWeight: 800,
                          background: INK,
                          color: ACCENT_TEXT,
                          border: `1px solid ${ACCENT_LINE}`,
                        }}
                      >
                        {relLabel}
                      </span>
                    )}
                  </div>
                  <h2
                    className="font-display"
                    style={{
                      margin: 0,
                      fontSize: isNext ? 22 : 17,
                      fontWeight: 900,
                      color: TEXT,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    {getJornadaTitle(fecha, lista)}
                  </h2>
                  <span className="font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                    {fecha === "Sin fecha" ? "SIN FECHA" : fmtFecha(fecha)} · {lista.length}{" "}
                    {lista.length === 1 ? "PARTIDO" : "PARTIDOS"}
                  </span>
                </div>
                {renderMatchList(lista, isNext)}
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
                  <div
                    style={{
                      marginBottom: 12,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                      gap: 4,
                    }}
                  >
                    <h3
                      className="font-display"
                      style={{
                        margin: 0,
                        fontSize: 16,
                        fontWeight: 900,
                        color: MUTED,
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                      }}
                    >
                      {getJornadaTitle(fecha, lista)}
                    </h3>
                    <span className="font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                      {fecha === "Sin fecha" ? "SIN FECHA" : fmtFecha(fecha)} · {lista.length}{" "}
                      {lista.length === 1 ? "PARTIDO" : "PARTIDOS"}
                    </span>
                  </div>
                  {renderMatchList(lista, false)}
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
