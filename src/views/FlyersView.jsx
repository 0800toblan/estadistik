import { useEffect, useMemo, useRef, useState } from "react";
import { Award, CalendarDays, Download, RotateCcw, Share2, Sparkles, Trophy } from "lucide-react";
import BackBar from "../components/BackBar";
import {
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  ELEVATED,
  FAINT,
  FLUOR,
  GOLD,
  INK,
  LINE,
  MUTED,
  ON_FLUOR,
  SURFACE,
  TEXT,
  btnGhost,
  btnPrimary,
} from "../lib/constants";
import { descargarFlyerPNG, exportarFlyerBlob, renderFlyerToCanvas } from "../lib/flyerCanvas";
import {
  FLYER_FORMATS,
  FLYER_TEMPLATES,
  TOP_CATEGORIES,
  calcularTopEstadisticas,
  datosFlyerMatchday,
  datosFlyerMvp,
  defaultsTextoFlyer,
  nombreArchivoFlyer,
} from "../lib/flyers";
import { fmtFecha } from "../lib/formatters";
import { matchesOf, teamName } from "../lib/helpers";
import { agruparJornadas } from "../lib/jornadas";

const EMPTY_OVERRIDES = { titulo: null, subtitulo: null, etiqueta: null, pie: null };

const TEMPLATE_ICONS = {
  tops: Trophy,
  mvp: Award,
  matchday: CalendarDays,
};

export default function FlyersView({
  db,
  setView,
  goBack,
  setToast,
  ligaId,
  liga,
  initialPreset = "tops",
}) {
  const presetValido = FLYER_TEMPLATES[initialPreset] ? initialPreset : "tops";

  const [tipo, setTipo] = useState(presetValido);
  const [formato, setFormato] = useState("stories");
  const [categoria, setCategoria] = useState("puntos");
  const [sexo, setSexo] = useState("todos");
  const [jornadaTops, setJornadaTops] = useState("todas");
  const [limite, setLimite] = useState(5);
  const [incluirEnCurso, setIncluirEnCurso] = useState(false);

  const [mvpModo, setMvpModo] = useState("jornada");
  const [mvpJornada, setMvpJornada] = useState("");
  const [mvpMatchId, setMvpMatchId] = useState("");

  const [matchdayJornada, setMatchdayJornada] = useState("");
  const [overrides, setOverrides] = useState(EMPTY_OVERRIDES);
  const [exportando, setExportando] = useState(false);

  const canvasRef = useRef(null);

  const partidosLiga = useMemo(() => matchesOf(db, ligaId), [db, ligaId]);
  const jornadas = useMemo(() => agruparJornadas(partidosLiga), [partidosLiga]);
  const partidosJugados = useMemo(
    () =>
      partidosLiga
        .filter((m) => m.estado === "finalizado" || m.estado === "en_curso")
        .sort((a, b) =>
          `${b.fecha || ""}${b.hora || ""}`.localeCompare(`${a.fecha || ""}${a.hora || ""}`),
        ),
    [partidosLiga],
  );

  const tops = useMemo(
    () =>
      calcularTopEstadisticas(db, ligaId, {
        categoria,
        sexo,
        jornada: jornadaTops,
        limite,
        incluirEnCurso,
      }),
    [db, ligaId, categoria, sexo, jornadaTops, limite, incluirEnCurso],
  );

  const mvpData = useMemo(
    () =>
      datosFlyerMvp(db, ligaId, {
        modo: mvpModo,
        jornada: mvpJornada ? Number(mvpJornada) : null,
        matchId: mvpMatchId || null,
      }),
    [db, ligaId, mvpModo, mvpJornada, mvpMatchId],
  );

  const matchdayData = useMemo(
    () =>
      datosFlyerMatchday(db, ligaId, {
        jornada: matchdayJornada ? Number(matchdayJornada) : null,
      }),
    [db, ligaId, matchdayJornada],
  );

  const textosDefault = useMemo(
    () =>
      defaultsTextoFlyer({
        tipo,
        ligaNombre: liga?.nombre,
        categoria,
        sexo,
        jornada: jornadaTops,
        mvpData,
        matchdayData,
      }),
    [tipo, liga?.nombre, categoria, sexo, jornadaTops, mvpData, matchdayData],
  );

  const textos = useMemo(
    () => ({
      titulo: overrides.titulo ?? textosDefault.titulo,
      subtitulo: overrides.subtitulo ?? textosDefault.subtitulo,
      etiqueta: overrides.etiqueta ?? textosDefault.etiqueta,
      pie: overrides.pie ?? textosDefault.pie,
    }),
    [overrides, textosDefault],
  );

  const tieneOverrides = Object.values(overrides).some((v) => v !== null);
  const formatoInfo = FLYER_FORMATS[formato] || FLYER_FORMATS.stories;
  const categoriaInfo = TOP_CATEGORIES[categoria] || TOP_CATEGORIES.puntos;

  const renderConfig = useMemo(
    () => ({
      tipo,
      formato,
      textos,
      tops,
      categoriaInfo,
      mvpData,
      matchdayData,
    }),
    [tipo, formato, textos, tops, categoriaInfo, mvpData, matchdayData],
  );

  useEffect(() => {
    let cancelado = false;
    const dibujar = () => {
      if (cancelado || !canvasRef.current) return;
      renderFlyerToCanvas(canvasRef.current, renderConfig);
    };
    dibujar();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(dibujar).catch(() => {});
    }
    return () => {
      cancelado = true;
    };
  }, [renderConfig]);

  const cambiarTipo = (nuevoTipo) => {
    setTipo(nuevoTipo);
    setOverrides(EMPTY_OVERRIDES);
  };

  const cambiarOverride = (campo, valor) => {
    setOverrides((prev) => ({ ...prev, [campo]: valor }));
  };

  const puedeCompartir = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleDescargar = async () => {
    if (!canvasRef.current || exportando) return;
    setExportando(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      renderFlyerToCanvas(canvasRef.current, renderConfig);
      const archivo = nombreArchivoFlyer({
        tipo,
        formato,
        ligaNombre: liga?.nombre,
        etiqueta: textos.etiqueta,
      });
      await descargarFlyerPNG(canvasRef.current, archivo);
      setToast?.(`Flyer PNG descargado (${formatoInfo.width}×${formatoInfo.height}).`);
    } catch (e) {
      setToast?.(e?.message || "No se pudo exportar el flyer.");
    } finally {
      setExportando(false);
    }
  };

  const handleCompartir = async () => {
    if (!canvasRef.current || exportando || !puedeCompartir) return;
    setExportando(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      renderFlyerToCanvas(canvasRef.current, renderConfig);
      const blob = await exportarFlyerBlob(canvasRef.current);
      const archivo = nombreArchivoFlyer({
        tipo,
        formato,
        ligaNombre: liga?.nombre,
        etiqueta: textos.etiqueta,
      });
      const file = new File([blob], archivo, { type: "image/png" });
      if (typeof navigator.canShare === "function" && !navigator.canShare({ files: [file] })) {
        await descargarFlyerPNG(canvasRef.current, archivo);
        setToast?.("Tu navegador no admite compartir imágenes: se descargó el PNG.");
      } else {
        await navigator.share({
          title: textos.titulo,
          text: `${textos.titulo} · ${liga?.nombre || "Estadistik"}`,
          files: [file],
        });
      }
    } catch (e) {
      if (e?.name !== "AbortError") {
        setToast?.("No se pudo compartir el flyer.");
      }
    } finally {
      setExportando(false);
    }
  };

  const fieldStyle = {
    border: `1px solid ${LINE}`,
    background: INK,
    color: TEXT,
  };

  const panelStyle = {
    border: `1px solid ${LINE}`,
    background: SURFACE,
  };

  return (
    <div className="flex flex-col gap-5">
      <BackBar
        onBack={() => (goBack ? goBack({ name: "home" }) : setView({ name: "home" }))}
        title={`Flyers · ${liga?.nombre || "Liga"}`}
      />

      {/* Cabecera compacta + selector rápido de plantilla */}
      <section
        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
        style={panelStyle}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles size={15} color={ACCENT_TEXT} />
            <span
              className="font-mono-tech text-[11px] font-extrabold tracking-[0.12em] uppercase"
              style={{ color: ACCENT_TEXT }}
            >
              ESTUDIO DE FLYERS // PNG HD
            </span>
          </div>
          <p className="mt-1 text-sm" style={{ color: MUTED }}>
            {FLYER_TEMPLATES[tipo]?.descripcion}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:flex sm:shrink-0">
          {Object.values(FLYER_TEMPLATES).map((tpl) => {
            const Icon = TEMPLATE_ICONS[tpl.id] || Sparkles;
            const activo = tipo === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => cambiarTipo(tpl.id)}
                className="font-mono-tech flex min-h-11 items-center justify-center gap-1.5 px-3 text-xs font-extrabold tracking-[0.06em] uppercase"
                style={{
                  background: activo ? FLUOR : ELEVATED,
                  color: activo ? ON_FLUOR : TEXT,
                  border: `1px solid ${activo ? FLUOR : LINE}`,
                  cursor: "pointer",
                }}
              >
                <Icon size={14} />
                <span>{tpl.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Grilla principal: Preview + Controles */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        {/* Columna de controles */}
        <div className="order-2 flex flex-col gap-4 lg:order-1">
          {/* Formato */}
          <div className="p-4" style={panelStyle}>
            <p
              className="font-mono-tech mb-2.5 text-[11px] font-extrabold tracking-[0.08em] uppercase"
              style={{ color: MUTED }}
            >
              01 // FORMATO DE SALIDA
            </p>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(FLYER_FORMATS).map((fmt) => {
                const activo = formato === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setFormato(fmt.id)}
                    className="font-mono-tech flex min-h-11 flex-col items-start justify-center px-3 py-2 text-left"
                    style={{
                      background: activo ? ACCENT_SOFT : INK,
                      border: `1px solid ${activo ? ACCENT_LINE : LINE}`,
                      color: activo ? ACCENT_TEXT : TEXT,
                      cursor: "pointer",
                    }}
                  >
                    <span className="text-xs font-extrabold uppercase">{fmt.label}</span>
                    <span className="text-[11px]" style={{ color: activo ? TEXT : MUTED }}>
                      {fmt.width} × {fmt.height} px
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filtros de datos según plantilla */}
          <div className="flex flex-col gap-3 p-4" style={panelStyle}>
            <p
              className="font-mono-tech text-[11px] font-extrabold tracking-[0.08em] uppercase"
              style={{ color: MUTED }}
            >
              02 // DATOS DE LA PLANTILLA
            </p>

            {tipo === "tops" && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span
                      className="font-mono-tech text-[11px] font-bold uppercase"
                      style={{ color: MUTED }}
                    >
                      Métrica
                    </span>
                    <select
                      value={categoria}
                      onChange={(e) => {
                        setCategoria(e.target.value);
                        setOverrides(EMPTY_OVERRIDES);
                      }}
                      className="min-h-11 w-full px-3 text-base outline-none"
                      style={fieldStyle}
                    >
                      {Object.values(TOP_CATEGORIES).map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span
                      className="font-mono-tech text-[11px] font-bold uppercase"
                      style={{ color: MUTED }}
                    >
                      Rama
                    </span>
                    <select
                      value={sexo}
                      onChange={(e) => {
                        setSexo(e.target.value);
                        setOverrides(EMPTY_OVERRIDES);
                      }}
                      className="min-h-11 w-full px-3 text-base outline-none"
                      style={fieldStyle}
                    >
                      <option value="todos">Mixto (todos)</option>
                      <option value="varon">Varones (♂)</option>
                      <option value="mujer">Mujeres (♀)</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span
                      className="font-mono-tech text-[11px] font-bold uppercase"
                      style={{ color: MUTED }}
                    >
                      Alcance
                    </span>
                    <select
                      value={jornadaTops}
                      onChange={(e) => {
                        setJornadaTops(e.target.value);
                        setOverrides(EMPTY_OVERRIDES);
                      }}
                      className="min-h-11 w-full px-3 text-base outline-none"
                      style={fieldStyle}
                    >
                      <option value="todas">Toda la liga</option>
                      {jornadas.map((j) => (
                        <option key={j.numero} value={String(j.numero)}>
                          Jornada {String(j.numero).padStart(2, "0")}
                          {j.fecha ? ` (${fmtFecha(j.fecha)})` : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex flex-col gap-1.5">
                    <span
                      className="font-mono-tech text-[11px] font-bold uppercase"
                      style={{ color: MUTED }}
                    >
                      Cantidad
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {[3, 5].map((n) => {
                        const act = limite === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setLimite(n)}
                            className="font-mono-tech min-h-11 text-xs font-extrabold uppercase"
                            style={{
                              background: act ? FLUOR : INK,
                              color: act ? ON_FLUOR : TEXT,
                              border: `1px solid ${act ? FLUOR : LINE}`,
                              cursor: "pointer",
                            }}
                          >
                            TOP {n}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={incluirEnCurso}
                    onChange={(e) => setIncluirEnCurso(e.target.checked)}
                    className="h-5 w-5 accent-[#CCFF00]"
                  />
                  <span style={{ color: MUTED }}>Incluir partidos en curso (en vivo)</span>
                </label>
              </>
            )}

            {tipo === "mvp" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "jornada", label: "Por jornada" },
                    { id: "partido", label: "Por partido" },
                  ].map((opt) => {
                    const act = mvpModo === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setMvpModo(opt.id);
                          setOverrides(EMPTY_OVERRIDES);
                        }}
                        className="font-mono-tech min-h-11 text-xs font-extrabold uppercase"
                        style={{
                          background: act ? FLUOR : INK,
                          color: act ? ON_FLUOR : TEXT,
                          border: `1px solid ${act ? FLUOR : LINE}`,
                          cursor: "pointer",
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {mvpModo === "jornada" ? (
                  <label className="flex flex-col gap-1.5">
                    <span
                      className="font-mono-tech text-[11px] font-bold uppercase"
                      style={{ color: MUTED }}
                    >
                      Jornada
                    </span>
                    <select
                      value={mvpJornada}
                      onChange={(e) => {
                        setMvpJornada(e.target.value);
                        setOverrides(EMPTY_OVERRIDES);
                      }}
                      className="min-h-11 w-full px-3 text-base outline-none"
                      style={fieldStyle}
                    >
                      <option value="">Automática (última con MVP)</option>
                      {jornadas.map((j) => (
                        <option key={j.numero} value={String(j.numero)}>
                          Jornada {String(j.numero).padStart(2, "0")}
                          {j.fecha ? ` · ${fmtFecha(j.fecha)}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="flex flex-col gap-1.5">
                    <span
                      className="font-mono-tech text-[11px] font-bold uppercase"
                      style={{ color: MUTED }}
                    >
                      Partido
                    </span>
                    <select
                      value={mvpMatchId}
                      onChange={(e) => {
                        setMvpMatchId(e.target.value);
                        setOverrides(EMPTY_OVERRIDES);
                      }}
                      className="min-h-11 w-full px-3 text-base outline-none"
                      style={fieldStyle}
                    >
                      <option value="">Último partido jugado</option>
                      {partidosJugados.map((m) => (
                        <option key={m.id} value={m.id}>
                          {fmtFecha(m.fecha)} · {teamName(db, m.equipo_a_id)} vs{" "}
                          {teamName(db, m.equipo_b_id)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}

            {tipo === "matchday" && (
              <label className="flex flex-col gap-1.5">
                <span
                  className="font-mono-tech text-[11px] font-bold uppercase"
                  style={{ color: MUTED }}
                >
                  Jornada a publicar
                </span>
                <select
                  value={matchdayJornada}
                  onChange={(e) => {
                    setMatchdayJornada(e.target.value);
                    setOverrides(EMPTY_OVERRIDES);
                  }}
                  className="min-h-11 w-full px-3 text-base outline-none"
                  style={fieldStyle}
                >
                  <option value="">Automática (jornada actual / próxima)</option>
                  {jornadas.map((j) => (
                    <option key={j.numero} value={String(j.numero)}>
                      Jornada {String(j.numero).padStart(2, "0")}
                      {j.fecha ? ` · ${fmtFecha(j.fecha)}` : ""} ({j.partidos.length} partidos)
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* Textos editables */}
          <div className="flex flex-col gap-3 p-4" style={panelStyle}>
            <div className="flex items-center justify-between gap-2">
              <p
                className="font-mono-tech text-[11px] font-extrabold tracking-[0.08em] uppercase"
                style={{ color: MUTED }}
              >
                03 // TEXTOS EDITABLES
              </p>
              {tieneOverrides && (
                <button
                  type="button"
                  onClick={() => setOverrides(EMPTY_OVERRIDES)}
                  className="font-mono-tech inline-flex min-h-11 items-center gap-1.5 px-2.5 text-[11px] font-bold uppercase"
                  style={{
                    background: "transparent",
                    border: `1px solid ${LINE}`,
                    color: GOLD,
                    cursor: "pointer",
                  }}
                >
                  <RotateCcw size={13} />
                  <span>Restaurar</span>
                </button>
              )}
            </div>

            <label className="flex flex-col gap-1">
              <span
                className="font-mono-tech text-[11px] font-bold uppercase"
                style={{ color: MUTED }}
              >
                Título principal
              </span>
              <input
                type="text"
                value={textos.titulo}
                onChange={(e) => cambiarOverride("titulo", e.target.value)}
                maxLength={42}
                className="min-h-11 w-full px-3 text-base outline-none"
                style={fieldStyle}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span
                className="font-mono-tech text-[11px] font-bold uppercase"
                style={{ color: MUTED }}
              >
                Subtítulo
              </span>
              <input
                type="text"
                value={textos.subtitulo}
                onChange={(e) => cambiarOverride("subtitulo", e.target.value)}
                maxLength={64}
                className="min-h-11 w-full px-3 text-base outline-none"
                style={fieldStyle}
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span
                  className="font-mono-tech text-[11px] font-bold uppercase"
                  style={{ color: MUTED }}
                >
                  Etiqueta / Jornada
                </span>
                <input
                  type="text"
                  value={textos.etiqueta}
                  onChange={(e) => cambiarOverride("etiqueta", e.target.value)}
                  maxLength={24}
                  className="min-h-11 w-full px-3 text-base outline-none"
                  style={fieldStyle}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span
                  className="font-mono-tech text-[11px] font-bold uppercase"
                  style={{ color: MUTED }}
                >
                  Pie / Sponsor
                </span>
                <input
                  type="text"
                  value={textos.pie}
                  onChange={(e) => cambiarOverride("pie", e.target.value)}
                  maxLength={48}
                  className="min-h-11 w-full px-3 text-base outline-none"
                  style={fieldStyle}
                />
              </label>
            </div>
          </div>

          {/* Botones de exportación */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleDescargar}
              disabled={exportando}
              className="flex min-h-12 flex-1 items-center justify-center gap-2"
              style={btnPrimary}
            >
              <Download size={16} />
              <span>{exportando ? "GENERANDO..." : "DESCARGAR PNG HD"}</span>
            </button>

            {puedeCompartir && (
              <button
                type="button"
                onClick={handleCompartir}
                disabled={exportando}
                className="flex min-h-12 items-center justify-center gap-2 sm:px-5"
                style={btnGhost}
              >
                <Share2 size={16} />
                <span>COMPARTIR</span>
              </button>
            )}
          </div>
        </div>

        {/* Columna de vista previa en vivo */}
        <div
          className="order-1 flex flex-col items-center gap-3 p-4 lg:sticky lg:top-20 lg:order-2"
          style={panelStyle}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span
              className="font-mono-tech text-[11px] font-bold uppercase"
              style={{ color: MUTED }}
            >
              VISTA PREVIA EN VIVO
            </span>
            <span
              className="font-mono-tech px-2 py-0.5 text-[11px] font-bold tabular-nums"
              style={{
                background: INK,
                border: `1px solid ${LINE}`,
                color: ACCENT_TEXT,
              }}
            >
              {formatoInfo.width} × {formatoInfo.height} · {formatoInfo.short}
            </span>
          </div>

          <div
            className="flex w-full justify-center p-2 sm:p-4"
            style={{
              background: INK,
              border: `1px solid ${LINE}`,
            }}
          >
            <canvas
              ref={canvasRef}
              aria-label={`Vista previa del flyer ${FLYER_TEMPLATES[tipo]?.label}`}
              className="block h-auto w-full"
              style={{
                maxWidth: formato === "stories" ? 360 : 420,
                border: `1px solid ${LINE}`,
              }}
            />
          </div>

          <p className="font-mono-tech text-center text-[11px]" style={{ color: FAINT }}>
            Estética oficial Estadistik (Asfalto + Flúor + Dorado). Se exporta en alta resolución.
          </p>
        </div>
      </div>
    </div>
  );
}
