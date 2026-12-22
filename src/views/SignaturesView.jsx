import { useMemo, useState } from "react";
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Calendar,
  ExternalLink,
  Filter,
  ListChecks,
  MapPin,
  PenTool,
  QrCode,
  Search,
  ShieldCheck,
} from "lucide-react";
import BackBar from "../components/BackBar";
import { EmptyState } from "../components/CommonModals";
import TeamSignatureQrModal from "../components/TeamSignatureQrModal";
import { fmtFecha } from "../lib/formatters";
import { openPlanillasWithSso } from "../lib/officialsCatalog";
import { supabase } from "../lib/supabase";
import {
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  ELEVATED,
  FLUOR,
  GOLD,
  GOLD_LINE,
  GOLD_SOFT,
  INK,
  LINE,
  MUTED,
  ON_FLUOR,
  SURFACE,
  TEXT,
  btnGhost,
  btnPrimary,
  cardStyle,
  inputStyle,
} from "../lib/constants";

const ESTADO_FILTROS = [
  { key: "activos", label: "Por iniciar / En vivo" },
  { key: "todos", label: "Todos" },
  { key: "finalizados", label: "Finalizados" },
];

export default function SignaturesView({
  db,
  liga,
  ligaId,
  setView,
  goBack,
  setToast,
  matchesOf,
  teamName,
  matchScore,
  isAdmin,
  userId,
}) {
  const [filtro, setFiltro] = useState("activos");
  const [busqueda, setBusqueda] = useState("");
  const [filterMode, setFilterMode] = useState("fecha");
  const [selectedFilterValue, setSelectedFilterValue] = useState("");
  const [sortDir, setSortDir] = useState("desc");
  const [openingId, setOpeningId] = useState("");
  const [qrMatch, setQrMatch] = useState(null);

  const allMatches = useMemo(() => matchesOf(db, ligaId) || [], [db, ligaId, matchesOf]);

  const jornadaOptions = useMemo(() => {
    const rondas = new Set();
    let hasCopa = false;
    let hasSinJornada = false;
    for (const m of allMatches) {
      const r = Number(m.ronda);
      if (Number.isFinite(r) && r > 0) {
        rondas.add(r);
      } else if (m.fase === "copa") {
        hasCopa = true;
      } else {
        hasSinJornada = true;
      }
    }
    const opts = Array.from(rondas)
      .sort((a, b) => a - b)
      .map((r) => ({ value: `ronda:${r}`, label: `Jornada ${r}` }));
    if (hasCopa) opts.push({ value: "copa", label: "Copa" });
    if (hasSinJornada) opts.push({ value: "sin_jornada", label: "Sin jornada" });
    return opts;
  }, [allMatches]);

  const fechaOptions = useMemo(() => {
    const fechas = new Set();
    for (const m of allMatches) {
      if (m.fecha) fechas.add(m.fecha);
    }
    return Array.from(fechas)
      .sort((a, b) => b.localeCompare(a))
      .map((f) => ({ value: f, label: fmtFecha(f) || f }));
  }, [allMatches]);

  const toggleFilterMode = () => {
    setFilterMode((prev) => (prev === "jornada" ? "fecha" : "jornada"));
    setSelectedFilterValue("");
  };

  const toggleSortDir = () => {
    setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
  };

  const partidos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const dir = sortDir === "asc" ? 1 : -1;
    const rondaKey = (m) => {
      const r = Number(m.ronda);
      if (Number.isFinite(r) && r > 0) return r;
      return m.fase === "copa" ? 9998 : 9999;
    };

    return allMatches
      .filter((m) => {
        if (filtro === "activos" && m.estado === "finalizado") return false;
        if (filtro === "finalizados" && m.estado !== "finalizado") return false;
        if (selectedFilterValue) {
          if (filterMode === "jornada") {
            if (selectedFilterValue.startsWith("ronda:")) {
              if (String(m.ronda || "") !== selectedFilterValue.slice(6)) return false;
            } else if (selectedFilterValue === "copa") {
              if (m.ronda || m.fase !== "copa") return false;
            } else if (selectedFilterValue === "sin_jornada") {
              if (m.ronda || m.fase === "copa") return false;
            }
          } else if (m.fecha !== selectedFilterValue) {
            return false;
          }
        }
        if (!q) return true;
        const a = teamName(db, m.equipo_a_id).toLowerCase();
        const b = teamName(db, m.equipo_b_id).toLowerCase();
        const sede = (m.lugar || m.cancha || "").toLowerCase();
        return a.includes(q) || b.includes(q) || sede.includes(q);
      })
      .sort((a, b) => {
        if (filterMode === "jornada") {
          const diffR = rondaKey(a) - rondaKey(b);
          if (diffR !== 0) return diffR * dir;
        }
        const dtA = `${a.fecha || ""} ${a.hora || ""}`;
        const dtB = `${b.fecha || ""} ${b.hora || ""}`;
        return dtA.localeCompare(dtB) * dir;
      });
  }, [allMatches, db, teamName, filtro, busqueda, filterMode, selectedFilterValue, sortDir]);

  const handleOpenFirmas = async (matchId = "") => {
    if (openingId) return;
    setOpeningId(matchId || "__general__");
    try {
      const res = await openPlanillasWithSso({
        matchId,
        supabase,
        baseUrl: import.meta.env.VITE_PLANILLAS_URL,
      });
      if (!res.authenticated && res.error) {
        setToast?.(`Planilla abierta sin auto-login: ${res.error}`);
      }
    } finally {
      setOpeningId("");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <BackBar onBack={() => goBack({ name: "home" })} label="Volver al inicio" />

      {/* Cabecera técnica */}
      <section
        style={{
          ...cardStyle,
          padding: "20px clamp(16px, 2.5vw, 28px)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 680 }}>
          <div
            className="font-mono-tech"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: ACCENT_TEXT,
            }}
          >
            <ShieldCheck size={14} />
            <span>
              {isAdmin ? "ADMIN" : "ORGANIZADOR"} · ACCESO DIRECTO A FIRMAS
              {liga?.nombre ? ` · ${liga.nombre}` : ""}
            </span>
          </div>
          <h1
            className="font-display"
            style={{
              margin: 0,
              fontSize: "clamp(22px, 3vw, 30px)",
              fontWeight: 900,
              letterSpacing: "-0.02em",
              color: TEXT,
            }}
          >
            PLANILLAS Y FIRMAS DIGITALES
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: MUTED, lineHeight: 1.5 }}>
            Abrí cualquier partido en la app de firmas e impresión A4 con tu sesión ya autenticada,
            sin volver a ingresar usuario ni contraseña.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleOpenFirmas(partidos[0]?.id || "")}
          disabled={Boolean(openingId)}
          style={{
            ...btnPrimary,
            minHeight: 46,
            padding: "12px 20px",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            opacity: openingId ? 0.7 : 1,
          }}
        >
          <PenTool size={16} />
          <span>{openingId === "__general__" ? "ABRIENDO…" : "ABRIR APP DE FIRMAS"}</span>
          <ExternalLink size={14} />
        </button>
      </section>

      {/* Filtros y búsqueda */}
      <section
        style={{
          ...cardStyle,
          padding: 14,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {ESTADO_FILTROS.map((f) => {
            const active = filtro === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFiltro(f.key)}
                className="font-mono-tech"
                style={{
                  minHeight: 44,
                  padding: "0 14px",
                  fontSize: 11,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  cursor: "pointer",
                  border: `1px solid ${active ? FLUOR : LINE}`,
                  background: active ? FLUOR : ELEVATED,
                  color: active ? ON_FLUOR : MUTED,
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            onClick={toggleFilterMode}
            title={`Cambiar filtro a ${filterMode === "jornada" ? "Fecha" : "Jornada"}`}
            className="font-mono-tech min-h-[44px] sm:min-h-[36px]"
            style={{
              padding: "0 10px",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 10,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              cursor: "pointer",
              border: `1px solid ${ACCENT_LINE}`,
              background: ACCENT_SOFT,
              color: ACCENT_TEXT,
              whiteSpace: "nowrap",
            }}
          >
            <Filter size={12} />
            <span>{filterMode === "jornada" ? "JORNADA" : "FECHA"}</span>
          </button>

          <select
            value={selectedFilterValue}
            onChange={(e) => setSelectedFilterValue(e.target.value)}
            aria-label="Filtrar por jornada o fecha"
            className="font-mono-tech min-h-[44px] sm:min-h-[36px] text-base sm:text-xs"
            style={{
              ...inputStyle,
              width: "auto",
              minWidth: 150,
              padding: "0 10px",
            }}
          >
            <option value="">
              {filterMode === "jornada" ? "Todas las jornadas" : "Todas las fechas"}
            </option>
            {(filterMode === "jornada" ? jornadaOptions : fechaOptions).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={toggleSortDir}
            title={sortDir === "asc" ? "Orden ascendente" : "Orden descendente"}
            aria-label={sortDir === "asc" ? "Orden ascendente" : "Orden descendente"}
            className="font-mono-tech min-h-[44px] sm:min-h-[36px]"
            style={{
              padding: "0 10px",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              fontSize: 10,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              cursor: "pointer",
              border: `1px solid ${LINE}`,
              background: ELEVATED,
              color: TEXT,
              whiteSpace: "nowrap",
            }}
          >
            {sortDir === "asc" ? (
              <ArrowUpNarrowWide size={13} />
            ) : (
              <ArrowDownWideNarrow size={13} />
            )}
            <span>{sortDir === "asc" ? "ASC" : "DESC"}</span>
          </button>
        </div>

        <div style={{ position: "relative", minWidth: 220, flex: "1 1 260px", maxWidth: 380 }}>
          <Search
            size={15}
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              color: MUTED,
              pointerEvents: "none",
            }}
          />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar equipo o cancha…"
            style={{
              ...inputStyle,
              minHeight: 44,
              paddingLeft: 36,
              fontSize: 16,
            }}
          />
        </div>
      </section>

      {/* Listado de partidos */}
      {partidos.length === 0 ? (
        <EmptyState
          icon={PenTool}
          title="No hay partidos para mostrar"
          desc="Probá cambiando el filtro o seleccionando otra liga arriba."
        />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 360px), 1fr))",
            gap: 12,
          }}
        >
          {partidos.map((m) => {
            const loc = teamName(db, m.equipo_a_id);
            const vis = teamName(db, m.equipo_b_id);
            const scA = matchScore(db, m.id, m.equipo_a_id);
            const scB = matchScore(db, m.id, m.equipo_b_id);
            const isLive = m.estado === "en_curso";
            const isRevision = m.estado === "en_revision";
            const isDone = m.estado === "finalizado";
            const isBusy = openingId === m.id;

            const badgeStyle = isLive
              ? {
                  background: ACCENT_SOFT,
                  color: ACCENT_TEXT,
                  border: `1px solid ${ACCENT_LINE}`,
                }
              : isDone
                ? { background: INK, color: MUTED, border: `1px solid ${LINE}` }
                : {
                    background: GOLD_SOFT,
                    color: GOLD,
                    border: `1px solid ${GOLD_LINE}`,
                  };

            return (
              <article
                key={m.id}
                style={{
                  ...cardStyle,
                  background: SURFACE,
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 14,
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <span
                      className="font-mono-tech"
                      style={{
                        ...badgeStyle,
                        padding: "3px 8px",
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                      }}
                    >
                      {isLive
                        ? "EN VIVO"
                        : isRevision
                          ? "EN REVISIÓN"
                          : isDone
                            ? "FINALIZADO"
                            : "POR INICIAR"}
                    </span>
                    <span className="font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                      {m.ronda ? `J${m.ronda}` : m.fase === "copa" ? "COPA" : "LIGA"}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr auto 1fr",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 15,
                        color: TEXT,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={loc}
                    >
                      {loc}
                    </div>
                    <div
                      className="font-mono-tech"
                      style={{
                        padding: "4px 10px",
                        background: INK,
                        border: `1px solid ${LINE}`,
                        fontSize: 14,
                        fontWeight: 900,
                        color: TEXT,
                      }}
                    >
                      {m.estado === "pendiente" ? "VS" : `${scA} : ${scB}`}
                    </div>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 15,
                        color: TEXT,
                        textAlign: "right",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={vis}
                    >
                      {vis}
                    </div>
                  </div>

                  <div
                    className="font-mono-tech"
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px 14px",
                      fontSize: 11,
                      color: MUTED,
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                      <Calendar size={12} />
                      {m.fecha || "Sin fecha"}
                      {m.hora ? ` · ${m.hora}` : ""}
                    </span>
                    {(m.lugar || m.cancha) && (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <MapPin size={12} />
                        {m.lugar || m.cancha}
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 1.05fr) minmax(0, 0.9fr)",
                    gap: 6,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenFirmas(m.id)}
                    disabled={Boolean(openingId)}
                    className="font-mono-tech min-h-[44px] sm:min-h-[34px]"
                    style={{
                      ...btnPrimary,
                      padding: "0 8px",
                      fontSize: 10,
                      letterSpacing: "0.04em",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4,
                      opacity: openingId && !isBusy ? 0.65 : 1,
                    }}
                  >
                    <PenTool size={12} />
                    <span>{isBusy ? "ABRIENDO…" : "FIRMAS"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setQrMatch({
                        id: m.id,
                        localName: loc,
                        visitanteName: vis,
                      })
                    }
                    className="font-mono-tech min-h-[44px] sm:min-h-[34px]"
                    style={{
                      ...btnGhost,
                      padding: "0 8px",
                      fontSize: 10,
                      letterSpacing: "0.04em",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4,
                      borderColor: ACCENT_LINE,
                      color: ACCENT_TEXT,
                    }}
                  >
                    <QrCode size={12} />
                    <span>QR</span>
                    <span className="hidden sm:inline">EQUIPOS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView({ name: "match", matchId: m.id })}
                    className="font-mono-tech min-h-[44px] sm:min-h-[34px]"
                    style={{
                      ...btnGhost,
                      padding: "0 8px",
                      fontSize: 10,
                      letterSpacing: "0.04em",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4,
                    }}
                  >
                    <ListChecks size={12} />
                    <span>PLANILLA</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <TeamSignatureQrModal
        open={Boolean(qrMatch)}
        onClose={() => setQrMatch(null)}
        matchId={qrMatch?.id || ""}
        localName={qrMatch?.localName || "Local"}
        visitanteName={qrMatch?.visitanteName || "Visitante"}
        userId={userId}
        setToast={setToast}
      />
    </div>
  );
}
