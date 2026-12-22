import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  CalendarDays,
  Check,
  Download,
  QrCode,
  Radio,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
} from "lucide-react";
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
  DEFAULT_PROMO_FEATURES,
  FLYER_FORMATS,
  FLYER_TEMPLATES,
  FLYER_TEXT_LIMITS,
  PROMO_FEATURES,
  TOP_CATEGORIES,
  calcularTopEstadisticas,
  datosFlyerEnVivo,
  datosFlyerMatchday,
  datosFlyerMvp,
  defaultsTextoFlyer,
  nombreArchivoFlyer,
  partidosOrdenadosPorJornada,
  recortarTextoFlyer,
  urlPublicaApp,
} from "../lib/flyers";
import { matchesOf, teamName } from "../lib/helpers";
import { agruparJornadas } from "../lib/jornadas";

const EMPTY_OVERRIDES = { titulo: null, subtitulo: null, etiqueta: null, pie: null };

const TEMPLATE_ICONS = {
  tops: Trophy,
  mvp: Award,
  matchday: CalendarDays,
  en_vivo: Radio,
  promo: QrCode,
};

function MatchCruceCard({
  matchCruce,
  matchdayData,
  formato,
  formatoInfo,
  ligaNombre,
  overrides,
  qrUrl,
  puedeCompartir,
  setToast,
  registerCanvas,
  onTriggerDonation,
}) {
  const canvasRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const defaults = useMemo(
    () =>
      defaultsTextoFlyer({
        tipo: "matchday_cruce",
        ligaNombre,
        matchdayData,
        matchCruce,
      }),
    [ligaNombre, matchdayData, matchCruce],
  );

  const textos = useMemo(
    () => ({
      titulo: recortarTextoFlyer(overrides.titulo ?? defaults.titulo, FLYER_TEXT_LIMITS.titulo),
      subtitulo: recortarTextoFlyer(
        overrides.subtitulo ?? defaults.subtitulo,
        FLYER_TEXT_LIMITS.subtitulo,
      ),
      etiqueta: recortarTextoFlyer(
        overrides.etiqueta ?? defaults.etiqueta,
        FLYER_TEXT_LIMITS.etiqueta,
      ),
      pie: recortarTextoFlyer(overrides.pie ?? defaults.pie, FLYER_TEXT_LIMITS.pie),
    }),
    [overrides, defaults],
  );

  const renderConfig = useMemo(
    () => ({
      tipo: "matchday_cruce",
      formato,
      textos,
      matchdayData,
      matchCruce,
      qrUrl,
    }),
    [formato, textos, matchdayData, matchCruce, qrUrl],
  );

  useEffect(() => {
    registerCanvas?.(matchCruce.id, { canvasRef, textos, matchCruce });
    return () => registerCanvas?.(matchCruce.id, null);
  }, [matchCruce, textos, registerCanvas]);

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

  const descargar = async () => {
    if (!canvasRef.current || busy) return;
    setBusy(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      renderFlyerToCanvas(canvasRef.current, renderConfig);
      const archivo = nombreArchivoFlyer({
        tipo: "matchday_cruce",
        formato,
        ligaNombre,
        etiqueta: textos.etiqueta,
        extra: `p${matchCruce.numeroPartido}-${matchCruce.equipoA}-vs-${matchCruce.equipoB}`,
      });
      await descargarFlyerPNG(canvasRef.current, archivo);
      setToast?.(`Flyer cruce ${matchCruce.numeroPartido} descargado.`);
      onTriggerDonation?.("flyer");
    } catch (e) {
      setToast?.(e?.message || "No se pudo descargar el flyer.");
    } finally {
      setBusy(false);
    }
  };

  const compartir = async () => {
    if (!canvasRef.current || busy || !puedeCompartir) return;
    setBusy(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      renderFlyerToCanvas(canvasRef.current, renderConfig);
      const blob = await exportarFlyerBlob(canvasRef.current);
      const archivo = nombreArchivoFlyer({
        tipo: "matchday_cruce",
        formato,
        ligaNombre,
        etiqueta: textos.etiqueta,
        extra: `p${matchCruce.numeroPartido}`,
      });
      const file = new File([blob], archivo, { type: "image/png" });
      if (typeof navigator.canShare === "function" && !navigator.canShare({ files: [file] })) {
        await descargarFlyerPNG(canvasRef.current, archivo);
        setToast?.("Tu navegador no admite compartir imágenes: se descargó el PNG.");
        onTriggerDonation?.("flyer");
      } else {
        await navigator.share({
          title: `${matchCruce.equipoA} vs ${matchCruce.equipoB}`,
          files: [file],
        });
      }
    } catch (e) {
      if (e?.name !== "AbortError") setToast?.("No se pudo compartir el flyer.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="flex w-[270px] shrink-0 flex-col gap-2.5 p-3 sm:w-[300px]"
      style={{
        background: INK,
        border: `1px solid ${LINE}`,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="font-mono-tech truncate text-[11px] font-extrabold uppercase"
          style={{ color: ACCENT_TEXT }}
        >
          PARTIDO {String(matchCruce.numeroPartido || 1).padStart(2, "0")}
        </span>
        <span className="font-mono-tech text-[10px]" style={{ color: MUTED }}>
          {formatoInfo.width}×{formatoInfo.height}
        </span>
      </div>

      <p className="font-display truncate text-sm font-black uppercase" style={{ color: TEXT }}>
        {matchCruce.equipoA} vs {matchCruce.equipoB}
      </p>

      <canvas
        ref={canvasRef}
        aria-label={`Flyer cruce ${matchCruce.equipoA} vs ${matchCruce.equipoB}`}
        className="block h-auto w-full"
        style={{ border: `1px solid ${LINE}` }}
      />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={descargar}
          disabled={busy}
          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 text-[11px]"
          style={btnPrimary}
        >
          <Download size={14} />
          <span>{busy ? "..." : "PNG"}</span>
        </button>
        {puedeCompartir && (
          <button
            type="button"
            onClick={compartir}
            disabled={busy}
            aria-label={`Compartir ${matchCruce.equipoA} vs ${matchCruce.equipoB}`}
            className="flex min-h-11 items-center justify-center px-3"
            style={btnGhost}
          >
            <Share2 size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

export default function FlyersView({
  db,
  setView,
  goBack,
  setToast,
  ligaId,
  liga,
  initialPreset = "tops",
  onTriggerDonation,
}) {
  const presetValido = FLYER_TEMPLATES[initialPreset] ? initialPreset : "tops";

  const [tipo, setTipo] = useState(presetValido);
  const [formato, setFormato] = useState("stories");
  const [categoria, setCategoria] = useState("puntos");
  const [sexo, setSexo] = useState("todos");
  const [jornadaTops, setJornadaTops] = useState("todas");
  const [limite, setLimite] = useState(5);

  const [mvpModo, setMvpModo] = useState("jornada");
  const [mvpJornada, setMvpJornada] = useState("");
  const [mvpMatchId, setMvpMatchId] = useState("");

  const [matchdayJornada, setMatchdayJornada] = useState("");
  const [matchdayModo, setMatchdayModo] = useState("jornada"); // "jornada" | "cruces"
  const [enVivoMatchId, setEnVivoMatchId] = useState("");
  const [promoIds, setPromoIds] = useState(DEFAULT_PROMO_FEATURES);
  const [promoIdentidad, setPromoIdentidad] = useState(false);

  const [overrides, setOverrides] = useState(EMPTY_OVERRIDES);
  const [exportando, setExportando] = useState(false);

  const canvasRef = useRef(null);
  const crucesRegistryRef = useRef(new Map());

  const registerCruceCanvas = useCallback((id, entry) => {
    if (entry) crucesRegistryRef.current.set(id, entry);
    else crucesRegistryRef.current.delete(id);
  }, []);

  const partidosLiga = useMemo(() => matchesOf(db, ligaId), [db, ligaId]);
  const jornadas = useMemo(() => agruparJornadas(partidosLiga), [partidosLiga]);
  const partidosFinalizadosPorJornada = useMemo(
    () =>
      partidosOrdenadosPorJornada(db, ligaId)
        .filter(({ match }) => match.estado === "finalizado")
        .reverse(),
    [db, ligaId],
  );

  const tops = useMemo(
    () =>
      calcularTopEstadisticas(db, ligaId, {
        categoria,
        sexo,
        jornada: jornadaTops,
        limite,
      }),
    [db, ligaId, categoria, sexo, jornadaTops, limite],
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

  const enVivoData = useMemo(
    () =>
      datosFlyerEnVivo(db, ligaId, {
        matchId: enVivoMatchId || null,
      }),
    [db, ligaId, enVivoMatchId],
  );

  const promoFeaturesSeleccionadas = useMemo(
    () => PROMO_FEATURES.filter((f) => promoIds.includes(f.id)),
    [promoIds],
  );

  const esModoCruces = tipo === "matchday" && matchdayModo === "cruces";
  const esPromoIdentidad = tipo === "promo" && promoIdentidad;
  const tipoParaDefaults = esModoCruces
    ? "matchday_cruce"
    : esPromoIdentidad
      ? "promo_identidad"
      : tipo;
  const primerCruce = matchdayData?.partidos?.[0] || null;

  const textosDefault = useMemo(
    () =>
      defaultsTextoFlyer({
        tipo: tipoParaDefaults,
        ligaNombre: liga?.nombre,
        categoria,
        sexo,
        jornada: jornadaTops,
        mvpData,
        matchdayData,
        matchCruce: primerCruce,
        enVivoData,
      }),
    [
      tipoParaDefaults,
      liga?.nombre,
      categoria,
      sexo,
      jornadaTops,
      mvpData,
      matchdayData,
      primerCruce,
      enVivoData,
    ],
  );

  const textos = useMemo(
    () => ({
      titulo: recortarTextoFlyer(
        overrides.titulo ?? textosDefault.titulo,
        FLYER_TEXT_LIMITS.titulo,
      ),
      subtitulo: recortarTextoFlyer(
        overrides.subtitulo ?? textosDefault.subtitulo,
        FLYER_TEXT_LIMITS.subtitulo,
      ),
      etiqueta: recortarTextoFlyer(
        overrides.etiqueta ?? textosDefault.etiqueta,
        FLYER_TEXT_LIMITS.etiqueta,
      ),
      pie: recortarTextoFlyer(overrides.pie ?? textosDefault.pie, FLYER_TEXT_LIMITS.pie),
    }),
    [overrides, textosDefault],
  );

  const tieneOverrides = Object.values(overrides).some((v) => v !== null);
  const formatoInfo = FLYER_FORMATS[formato] || FLYER_FORMATS.stories;
  const categoriaInfo = TOP_CATEGORIES[categoria] || TOP_CATEGORIES.puntos;
  const qrUrl = useMemo(() => urlPublicaApp(), []);

  const renderConfig = useMemo(
    () => ({
      tipo: esPromoIdentidad ? "promo_identidad" : tipo,
      formato,
      textos,
      tops,
      categoriaInfo,
      mvpData,
      matchdayData,
      enVivoData,
      promoFeatures: promoFeaturesSeleccionadas,
      qrUrl,
    }),
    [
      esPromoIdentidad,
      tipo,
      formato,
      textos,
      tops,
      categoriaInfo,
      mvpData,
      matchdayData,
      enVivoData,
      promoFeaturesSeleccionadas,
      qrUrl,
    ],
  );

  useEffect(() => {
    if (esModoCruces) return;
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
  }, [renderConfig, esModoCruces]);

  const cambiarTipo = (nuevoTipo) => {
    setTipo(nuevoTipo);
    setOverrides(EMPTY_OVERRIDES);
  };

  const cambiarOverride = (campo, valor) => {
    const max = FLYER_TEXT_LIMITS[campo];
    setOverrides((prev) => ({ ...prev, [campo]: recortarTextoFlyer(valor, max) }));
  };

  const togglePromoFeature = (id) => {
    setPromoIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) {
          setToast?.("Dejá al menos una funcionalidad seleccionada.");
          return prev;
        }
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 6) {
        setToast?.("Podés mostrar hasta 6 funcionalidades en el flyer.");
        return prev;
      }
      return [...prev, id];
    });
  };

  const puedeCompartir = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleDescargar = async () => {
    if (!canvasRef.current || exportando) return;
    setExportando(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      renderFlyerToCanvas(canvasRef.current, renderConfig);
      const archivo = nombreArchivoFlyer({
        tipo: esPromoIdentidad ? "promo_identidad" : tipo,
        formato,
        ligaNombre: liga?.nombre,
        etiqueta: textos.etiqueta,
      });
      await descargarFlyerPNG(canvasRef.current, archivo);
      setToast?.(`Flyer PNG descargado (${formatoInfo.width}×${formatoInfo.height}).`);
      onTriggerDonation?.("flyer");
    } catch (e) {
      setToast?.(e?.message || "No se pudo exportar el flyer.");
    } finally {
      setExportando(false);
    }
  };

  const handleDescargarTodosCruces = async () => {
    if (exportando || matchdayData.partidos.length === 0) return;
    setExportando(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      let count = 0;
      for (const p of matchdayData.partidos) {
        const entry = crucesRegistryRef.current.get(p.id);
        const canvas = entry?.canvasRef?.current;
        if (!canvas) continue;
        const archivo = nombreArchivoFlyer({
          tipo: "matchday_cruce",
          formato,
          ligaNombre: liga?.nombre,
          etiqueta: entry.textos.etiqueta,
          extra: `p${p.numeroPartido}-${p.equipoA}-vs-${p.equipoB}`,
        });
        await descargarFlyerPNG(canvas, archivo);
        count += 1;
      }
      setToast?.(`${count} flyer(s) de cruce descargado(s).`);
      if (count > 0) onTriggerDonation?.("flyer");
    } catch (e) {
      setToast?.(e?.message || "No se pudieron descargar todos los cruces.");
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
        tipo: esPromoIdentidad ? "promo_identidad" : tipo,
        formato,
        ligaNombre: liga?.nombre,
        etiqueta: textos.etiqueta,
      });
      const file = new File([blob], archivo, { type: "image/png" });
      if (typeof navigator.canShare === "function" && !navigator.canShare({ files: [file] })) {
        await descargarFlyerPNG(canvasRef.current, archivo);
        setToast?.("Tu navegador no admite compartir imágenes: se descargó el PNG.");
        onTriggerDonation?.("flyer");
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

      {/* Cabecera compacta + selector rápido de 5 plantillas */}
      <section className="flex flex-col gap-3 p-4" style={panelStyle}>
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

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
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

      {/* Grilla principal: Controles + Vista previa */}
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
                      {fmt.id === "stories" ? "Incluye QR abajo" : "Sin QR (salvo Promo)"}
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
                      <option value="varon">Rama masculina</option>
                      <option value="mujer">Rama femenina</option>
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
                      Partido finalizado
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
                      <option value="">Último partido finalizado</option>
                      {partidosFinalizadosPorJornada.map(({ match, jornadaNumero }) => (
                        <option key={match.id} value={match.id}>
                          J{String(jornadaNumero).padStart(2, "0")} ·{" "}
                          {teamName(db, match.equipo_a_id)} vs {teamName(db, match.equipo_b_id)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}

            {tipo === "matchday" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "jornada", label: "Jornada completa" },
                    { id: "cruces", label: "Por cruce (c/u)" },
                  ].map((opt) => {
                    const act = matchdayModo === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setMatchdayModo(opt.id);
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
                        Jornada {String(j.numero).padStart(2, "0")} ({j.partidos.length} partidos)
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {tipo === "en_vivo" && (
              <label className="flex flex-col gap-1.5">
                <span
                  className="font-mono-tech text-[11px] font-bold uppercase"
                  style={{ color: MUTED }}
                >
                  Partido en curso
                </span>
                {enVivoData.partidosEnCurso.length === 0 ? (
                  <p
                    className="font-mono-tech px-3 py-2.5 text-xs"
                    style={{ border: `1px solid ${LINE}`, background: INK, color: MUTED }}
                  >
                    No hay partidos en curso en este momento. Iniciá uno en planilla para armar el
                    flyer en vivo.
                  </p>
                ) : (
                  <select
                    value={enVivoMatchId || enVivoData.partidosEnCurso[0]?.id || ""}
                    onChange={(e) => {
                      setEnVivoMatchId(e.target.value);
                      setOverrides(EMPTY_OVERRIDES);
                    }}
                    className="min-h-11 w-full px-3 text-base outline-none"
                    style={fieldStyle}
                  >
                    {enVivoData.partidosEnCurso.map((p) => (
                      <option key={p.id} value={p.id}>
                        J{String(p.jornadaNumero).padStart(2, "0")} · {p.equipoA} vs {p.equipoB}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            )}

            {tipo === "promo" && (
              <div className="flex flex-col gap-2">
                <span
                  className="font-mono-tech text-[11px] font-bold uppercase"
                  style={{ color: MUTED }}
                >
                  Funcionalidades a destacar ({promoIds.length}/6)
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PROMO_FEATURES.map((f) => {
                    const activo = promoIds.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => togglePromoFeature(f.id)}
                        className="flex min-h-11 items-center gap-2 px-3 py-2 text-left"
                        style={{
                          background: activo ? ACCENT_SOFT : INK,
                          border: `1px solid ${activo ? ACCENT_LINE : LINE}`,
                          color: activo ? TEXT : MUTED,
                          cursor: "pointer",
                        }}
                      >
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center"
                          style={{
                            background: activo ? FLUOR : SURFACE,
                            color: ON_FLUOR,
                            border: `1px solid ${activo ? FLUOR : LINE}`,
                          }}
                        >
                          {activo && <Check size={13} strokeWidth={3} />}
                        </span>
                        <span className="font-mono-tech text-xs font-bold uppercase">
                          {f.titulo}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPromoIdentidad((v) => !v);
                    setOverrides(EMPTY_OVERRIDES);
                  }}
                  className="font-mono-tech mt-1 flex min-h-12 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                  style={{
                    background: promoIdentidad ? FLUOR : ELEVATED,
                    color: promoIdentidad ? ON_FLUOR : TEXT,
                    border: `1px solid ${promoIdentidad ? FLUOR : GOLD}`,
                    cursor: "pointer",
                  }}
                >
                  <span className="flex items-center gap-2 text-xs font-extrabold tracking-[0.05em] uppercase">
                    <Sparkles size={15} />
                    <span>IDENTIDAD ESTADISTIK // MANIFIESTO</span>
                  </span>
                  <span className="text-[10px] font-extrabold uppercase">
                    {promoIdentidad ? "ACTIVO" : "PRESENTACIÓN"}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Textos editables con límite estricto de caracteres */}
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

            {[
              { key: "titulo", label: "Título principal" },
              { key: "subtitulo", label: "Subtítulo" },
            ].map((item) => (
              <label key={item.key} className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono-tech text-[11px] font-bold uppercase"
                    style={{ color: MUTED }}
                  >
                    {item.label}
                  </span>
                  <span
                    className="font-mono-tech text-[10px] tabular-nums"
                    style={{ color: FAINT }}
                  >
                    {textos[item.key].length}/{FLYER_TEXT_LIMITS[item.key]}
                  </span>
                </span>
                <input
                  type="text"
                  value={textos[item.key]}
                  onChange={(e) => cambiarOverride(item.key, e.target.value)}
                  maxLength={FLYER_TEXT_LIMITS[item.key]}
                  className="min-h-11 w-full px-3 text-base outline-none"
                  style={fieldStyle}
                />
              </label>
            ))}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { key: "etiqueta", label: "Etiqueta / Jornada" },
                { key: "pie", label: "Pie / Sponsor" },
              ].map((item) => (
                <label key={item.key} className="flex flex-col gap-1">
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono-tech text-[11px] font-bold uppercase"
                      style={{ color: MUTED }}
                    >
                      {item.label}
                    </span>
                    <span
                      className="font-mono-tech text-[10px] tabular-nums"
                      style={{ color: FAINT }}
                    >
                      {textos[item.key].length}/{FLYER_TEXT_LIMITS[item.key]}
                    </span>
                  </span>
                  <input
                    type="text"
                    value={textos[item.key]}
                    onChange={(e) => cambiarOverride(item.key, e.target.value)}
                    maxLength={FLYER_TEXT_LIMITS[item.key]}
                    className="min-h-11 w-full px-3 text-base outline-none"
                    style={fieldStyle}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Botones de exportación */}
          {esModoCruces ? (
            <button
              type="button"
              onClick={handleDescargarTodosCruces}
              disabled={exportando || matchdayData.partidos.length === 0}
              className="flex min-h-12 w-full items-center justify-center gap-2"
              style={btnPrimary}
            >
              <Download size={16} />
              <span>
                {exportando
                  ? "GENERANDO..."
                  : `DESCARGAR TODOS LOS CRUCES (${matchdayData.partidos.length})`}
              </span>
            </button>
          ) : (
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
          )}
        </div>

        {/* Columna de vista previa */}
        <div
          className="order-1 flex min-w-0 flex-col gap-3 p-4 lg:sticky lg:top-20 lg:order-2"
          style={panelStyle}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span
              className="font-mono-tech text-[11px] font-bold uppercase"
              style={{ color: MUTED }}
            >
              {esModoCruces
                ? `CRUCES DE LA JORNADA (${matchdayData.partidos.length})`
                : "VISTA PREVIA EN VIVO"}
            </span>
            <span
              className="font-mono-tech px-2 py-0.5 text-[11px] font-bold tabular-nums"
              style={{
                background: INK,
                border: `1px solid ${LINE}`,
                color: ACCENT_TEXT,
              }}
            >
              {formatoInfo.width} × {formatoInfo.height}
            </span>
          </div>

          {esModoCruces ? (
            matchdayData.partidos.length === 0 ? (
              <div
                className="p-8 text-center"
                style={{ background: INK, border: `1px solid ${LINE}` }}
              >
                <p className="font-display text-lg font-black uppercase" style={{ color: TEXT }}>
                  Sin cruces en la jornada
                </p>
                <p className="mt-1 text-xs" style={{ color: MUTED }}>
                  Elegí una jornada con partidos cargados.
                </p>
              </div>
            ) : (
              <div className="flex w-full min-w-0 flex-nowrap gap-4 overflow-x-auto pb-2">
                {matchdayData.partidos.map((p) => (
                  <MatchCruceCard
                    key={p.id}
                    matchCruce={p}
                    matchdayData={matchdayData}
                    formato={formato}
                    formatoInfo={formatoInfo}
                    ligaNombre={liga?.nombre}
                    overrides={overrides}
                    qrUrl={qrUrl}
                    puedeCompartir={puedeCompartir}
                    setToast={setToast}
                    registerCanvas={registerCruceCanvas}
                    onTriggerDonation={onTriggerDonation}
                  />
                ))}
              </div>
            )
          ) : (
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
          )}

          <p className="font-mono-tech text-center text-[11px]" style={{ color: FAINT }}>
            {formato === "stories" || tipo === "promo"
              ? `QR integrado hacia ${qrUrl.replace(/^https?:\/\//i, "")}`
              : "Formato Feed 4:5 limpio sin QR."}
          </p>
        </div>
      </div>
    </div>
  );
}
