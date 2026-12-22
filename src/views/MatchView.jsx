import { useState, useEffect, useCallback, useRef } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  Repeat,
  Minus,
  Plus,
  Clock,
  Activity,
  Calendar,
  MapPin,
  Pencil,
  Trash2,
  Unlock,
  Trophy,
  UserPlus,
  Maximize2,
  X,
  Radio,
  User,
  ExternalLink,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  PenTool,
  QrCode,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { agruparAsistenciasConGoles, eventoStat } from "../lib/eventos";
import { TIMER_STAGES, calcularEstadoTimer, esEtapaDeJuego, restanteDeEtapa } from "../lib/timer";
import { useWakeLock } from "../lib/useWakeLock";
import { mapearComandoATimerLocal } from "../lib/localTimerBridge";
import { parsePlanilleros } from "../lib/planilleros";
import { mvpsDelPartidoPorGenero } from "../lib/mvp";
import BackBar from "../components/BackBar";
import CourtBoard from "../components/CourtBoard";
import { MvpCard, ValoracionGlosario } from "../components/MvpCard";
import { EmptyState, Modal } from "../components/CommonModals";
import OfficialSignaturesModal from "../components/OfficialSignaturesModal";
import MatchQrModal from "../components/MatchQrModal";
import { QR_SCOPES, resolveMatchPermissions } from "../lib/qrMatchAccess";
import {
  areOfficialSignaturesComplete,
  buildPlanillasAppUrl,
  openPlanillasWithSso,
} from "../lib/officialsCatalog";
import { EditMatchModal, DeleteMatchModal } from "../components/MatchModals";
import RevisionMatchPanel, { RevisionChangesDrawer } from "../components/RevisionMatchPanel";
import PreMatchSetupModal, { isPreMatchSetupComplete } from "../components/PreMatchSetupModal";
import {
  SEXO,
  EN_CANCHA,
  POR_ZONA,
  POR_SEXO,
  MAX_CAMBIOS,
  SEGUNDOS_POR_TIEMPO,
  MINUTOS_POR_EQUIPO,
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  AMBER_BG,
  CARD_BORDER_SUBTLE,
  COLOR_A,
  COLOR_B,
  ACCIONES,
  INK,
  SURFACE,
  ELEVATED,
  LINE,
  LINE_SOFT,
  FLUOR,
  ON_FLUOR,
  MUTED,
  FAINT,
  RED,
  TEXT,
  GOLD,
  GOLD_SOFT,
  DANGER_BG,
  DANGER_STRONG_BG,
  WARNING_BG,
  YELLOW_BORDER,
  YELLOW_TEXT,
  cardStyle,
  inputStyle,
  btnPrimary,
  btnGhost,
  btnDanger,
} from "../lib/constants";
import {
  verNombre,
  porGenero,
  fmtFecha,
  fmtRelojNeto,
  calcularSegundosActuales,
} from "../lib/formatters";
import {
  uid,
  elegirZona,
  emptyStat,
  readStat,
  estaExpulsado,
  teamName,
  resumenStats,
  matchScore,
  calcularResultadoFinal,
} from "../lib/helpers";
import {
  estadoPeriodo,
  minutoDe,
  minutosUsados,
  periodoCorto,
  periodoLabel,
  puedePedirMinuto,
  juegoReanudadoParaMinuto,
  segundosDeEvento,
} from "../lib/clock";

export default function MatchView({
  db,
  commit,
  syncMatchRow,
  syncStatRow,
  removeStatRow,
  clearMatchStats,
  matchId,
  setView,
  goBack,
  canEdit,
  isAdmin,
  isLigaOrganizer,
  userId,
  qrSession = null,
  setToast,
}) {
  const match = db.matches.find((m) => m.id === matchId);
  const perms = resolveMatchPermissions({
    matchId,
    baseCanEdit: canEdit,
    isQrSession: Boolean(qrSession?.isQrSession),
    qrMatchId: qrSession?.qrMatchId,
    qrScope: qrSession?.qrScope,
  });
  const canOperateAny = perms.canEditAny;
  const canOperateTimer = perms.canEditTimer;
  const canManageQr = Boolean(isAdmin || isLigaOrganizer);
  const lockedTab = perms.lockedSide === "L" ? "a" : perms.lockedSide === "V" ? "b" : null;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetStatsOpen, setResetStatsOpen] = useState(false);
  const [resettingStats, setResettingStats] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [incidenciasBottomOpen, setIncidenciasBottomOpen] = useState(false);
  const [revisionChangesOpen, setRevisionChangesOpen] = useState(false);
  const [dorsalTarget, setDorsalTarget] = useState(null);
  const [tab, setTab] = useState(() => lockedTab || "a");
  const activeTab = lockedTab || tab;
  const canOperateActiveTeam = activeTab === "a" ? perms.canEditLocal : perms.canEditVisitante;
  const [onlineOperators, setOnlineOperators] = useState([]);
  const [vistaLog, setVistaLog] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [compactToolsOpen, setCompactToolsOpen] = useState(false);
  const [timeoutModalOpen, setTimeoutModalOpen] = useState(false);
  const nativeFullscreenRef = useRef(false);

  // Mantener la pantalla encendida en modo pantalla completa o partido en curso
  useWakeLock(fullscreen || Boolean(canOperateAny && match?.estado === "en_curso"));

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [timerBusy, setTimerBusy] = useState(false);
  const [realtimeOk, setRealtimeOk] = useState(false);
  const localWsRef = useRef(null);
  const [eventos, setEventos] = useState([]);
  const eventosAgrupados = agruparAsistenciasConGoles(eventos);
  const [cargandoEventos, setCargandoEventos] = useState(false);

  const [preMatchOpen, setPreMatchOpen] = useState(false);
  const [officialSigsOpen, setOfficialSigsOpen] = useState(false);
  const [officialSignaturesComplete, setOfficialSignaturesComplete] = useState(false);
  const handleOfficialSignaturesChange = useCallback((rows) => {
    setOfficialSignaturesComplete(areOfficialSignaturesComplete(rows));
  }, []);
  const [preMatchLoaded, setPreMatchLoaded] = useState(false);
  const [officialsMap, setOfficialsMap] = useState({
    arbitro_1: "",
    arbitro_2: "",
    entrenador_a: "",
    entrenador_b: "",
  });
  const [noJuegaMap, setNoJuegaMap] = useState({});
  const [rosterConfirmed, setRosterConfirmed] = useState(false);

  const gestionaLiga = Boolean(isAdmin || isLigaOrganizer);
  const pendiente = match?.estado === "pendiente";
  const enRevision = match?.estado === "en_revision";
  const finalized = match?.estado === "finalizado";
  const enCurso = match?.estado === "en_curso";
  const revisionCambios = Array.isArray(match?.revision_cambios) ? match.revision_cambios : [];

  const planillerosLista = parsePlanilleros(match?.planillero_nombre || "");
  const preMatchCompleto = isPreMatchSetupComplete({
    planilleros: planillerosLista,
    arbitro1: officialsMap.arbitro_1,
    dtA: officialsMap.entrenador_a,
    dtB: officialsMap.entrenador_b,
    rosterConfirmed,
  });

  useEffect(() => {
    let cancelled = false;
    if (!matchId || !perms.canEditPreMatch || finalized) {
      setPreMatchLoaded(true);
      return undefined;
    }

    (async () => {
      try {
        const [sigRes, rosterRes] = await Promise.all([
          supabase
            .from("match_signatures")
            .select("rol, nombre_firmante, firma_data_url, habilitado_re_firma")
            .eq("partido_id", matchId)
            .neq("rol", "jugador"),
          supabase.from("match_roster").select("jugador_id, no_juega").eq("partido_id", matchId),
        ]);

        if (cancelled) return;

        const nextOfficials = {
          arbitro_1: "",
          arbitro_2: "",
          entrenador_a: "",
          entrenador_b: "",
        };
        for (const row of sigRes.data || []) {
          if (row.rol in nextOfficials) {
            nextOfficials[row.rol] = row.nombre_firmante || "";
          }
        }
        const nextNoJuega = {};
        for (const row of rosterRes.data || []) {
          if (row.no_juega) nextNoJuega[row.jugador_id] = true;
        }
        const hasRosterRows = (rosterRes.data || []).length > 0;
        const sigsComplete = areOfficialSignaturesComplete(sigRes.data || []);

        setOfficialsMap(nextOfficials);
        setNoJuegaMap(nextNoJuega);
        setRosterConfirmed(hasRosterRows);
        setOfficialSignaturesComplete(sigsComplete);
        setPreMatchLoaded(true);

        const completo = isPreMatchSetupComplete({
          planilleros: parsePlanilleros(match?.planillero_nombre || ""),
          arbitro1: nextOfficials.arbitro_1,
          dtA: nextOfficials.entrenador_a,
          dtB: nextOfficials.entrenador_b,
          rosterConfirmed: hasRosterRows,
        });
        if (!completo) {
          setPreMatchOpen(true);
        } else if (!sigsComplete) {
          setOfficialSigsOpen(true);
        }
      } catch {
        if (!cancelled) setPreMatchLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [matchId, perms.canEditPreMatch, finalized]);

  const timerEstado = calcularEstadoTimer(match, nowMs, serverOffsetMs);
  const periodo = Number(match?.periodo) || 1;
  const periodoEstado = estadoPeriodo(match);
  const basePeriodo = Number(match?.periodo_base_segundos) || 0;
  const segundosPeriodo = esEtapaDeJuego(timerEstado.etapa) ? timerEstado.transcurridoSeg : 0;
  const segundosNetos = esEtapaDeJuego(timerEstado.etapa)
    ? basePeriodo + timerEstado.transcurridoSeg
    : Number(match?.reloj_segundos) || 0;
  const periodoEnCurso = enCurso && periodoEstado === "en_curso";
  const primerTiempoFinalizado = enCurso && periodo === 1 && periodoEstado === "finalizado";
  const segundoTiempoFinalizado = enCurso && periodo === 2 && periodoEstado === "finalizado";
  const puedeIniciarPrimerTiempo =
    canOperateTimer && !finalized && periodo === 1 && periodoEstado === "pendiente";
  const puedeIniciarSegundoTiempo = canOperateTimer && primerTiempoFinalizado;
  const puedeReanudarSegundoTiempo = canOperateTimer && segundoTiempoFinalizado;
  const tiempoCumplido = esEtapaDeJuego(timerEstado.etapa) && timerEstado.restanteSeg === 0;
  const etiquetaPeriodo = primerTiempoFinalizado
    ? "ENTRETIEMPO"
    : `${periodoCorto(periodo)} · ${periodoLabel(periodo).toUpperCase()}`;
  const estadoRelojTexto = timerEstado.timeoutActivo
    ? "TIEMPO MUERTO"
    : !esEtapaDeJuego(timerEstado.etapa)
      ? timerEstado.corriendo
        ? `${timerEstado.corto} ●`
        : timerEstado.etiqueta
      : pendiente
        ? "SIN INICIAR"
        : periodoEstado === "pendiente"
          ? "POR INICIAR"
          : periodoEnCurso
            ? tiempoCumplido
              ? "TIEMPO CUMPLIDO"
              : timerEstado.corriendo
                ? "NETO ●"
                : "PAUSADO"
            : primerTiempoFinalizado
              ? "ENTRETIEMPO"
              : "FINALIZADO";

  useEffect(() => {
    setNowMs(Date.now());
    if (!match?.reloj_corriendo && !match?.timeout_activo) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(id);
  }, [
    match?.id,
    match?.reloj_corriendo,
    match?.reloj_actualizado_en,
    match?.timeout_activo,
    match?.timeout_inicio_en,
  ]);

  // Sincronización en tiempo real entre múltiples planilleros y espectadores (PC + celular).
  const refrescarPartidoEnVivo = useCallback(async () => {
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
      .channel(`match-live-${matchId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "matches",
          filter: `id=eq.${matchId}`,
        },
        (payload) => {
          if (payload?.new) {
            syncMatchRow?.(payload.new);
            setNowMs(Date.now());
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "stats",
          filter: `partido_id=eq.${matchId}`,
        },
        (payload) => {
          if (payload?.eventType === "DELETE" && payload?.old?.id) {
            removeStatRow?.(payload.old.id);
          } else if (payload?.new) {
            syncStatRow?.(payload.new);
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "match_events",
          filter: `partido_id=eq.${matchId}`,
        },
        (payload) => {
          if (payload?.eventType === "DELETE" && payload?.old?.id) {
            setEventos((prev) => prev.filter((e) => e.id !== payload.old.id));
            return;
          }
          const nuevo = payload?.new;
          if (!nuevo?.id) return;
          setEventos((prev) => (prev.some((e) => e.id === nuevo.id) ? prev : [nuevo, ...prev]));
        },
      )
      .on("presence", { event: "sync" }, () => {
        if (typeof channel.presenceState !== "function") return;
        const st = channel.presenceState() || {};
        const byScope = new Map();
        for (const item of Object.values(st).flat()) {
          if (item && item.scope && !byScope.has(item.scope)) {
            byScope.set(item.scope, item);
          }
        }
        setOnlineOperators(Array.from(byScope.values()));
      })
      .subscribe(async (status) => {
        const ok = status === "SUBSCRIBED";
        setRealtimeOk(ok);
        if (ok && canOperateAny && typeof channel.track === "function") {
          try {
            await channel.track({
              scope: perms.effectiveScope,
              label: qrSession?.isQrSession
                ? QR_SCOPES[qrSession.qrScope]?.shortLabel || "QR"
                : isAdmin
                  ? "ADMIN"
                  : "MESA",
              ts: Date.now(),
            });
          } catch {
            // Ignorar errores transitorios de presencia
          }
        }
      });

    const alVolver = () => {
      if (document.visibilityState === "visible") refrescarPartidoEnVivo();
    };
    window.addEventListener("focus", refrescarPartidoEnVivo);
    window.addEventListener("online", refrescarPartidoEnVivo);
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      setRealtimeOk(false);
      setOnlineOperators([]);
      window.removeEventListener("focus", refrescarPartidoEnVivo);
      window.removeEventListener("online", refrescarPartidoEnVivo);
      document.removeEventListener("visibilitychange", alVolver);
      supabase.removeChannel(channel);
    };
  }, [
    matchId,
    syncMatchRow,
    syncStatRow,
    removeStatRow,
    refrescarPartidoEnVivo,
    canOperateAny,
    perms.effectiveScope,
    qrSession?.isQrSession,
    qrSession?.qrScope,
    isAdmin,
  ]);

  // Respaldo de polling cada 5s si Realtime no está conectado (ej. WebSocket dormido en celular)
  useEffect(() => {
    if (!matchId || finalized || realtimeOk) return;
    const id = setInterval(() => {
      refrescarPartidoEnVivo();
    }, 5000);
    return () => clearInterval(id);
  }, [matchId, finalized, realtimeOk, refrescarPartidoEnVivo]);

  // Puente automático hacia KORFBALL TIMER local (ws://localhost:3000/ws)
  useEffect(() => {
    if (!canOperateTimer || finalized || typeof WebSocket === "undefined") {
      if (localWsRef.current) {
        localWsRef.current.close();
        localWsRef.current = null;
      }
      return;
    }

    let disposed = false;
    const ws = new WebSocket("ws://localhost:3000/ws");
    localWsRef.current = ws;

    ws.onopen = () => {
      if (disposed) {
        ws.close();
        return;
      }
      ws.send(JSON.stringify({ type: "REGISTER", role: "controller", token: "KBLL27" }));
    };

    ws.onclose = () => {
      if (localWsRef.current === ws) localWsRef.current = null;
    };

    ws.onerror = () => {
      ws.close();
    };

    return () => {
      disposed = true;
      ws.close();
      if (localWsRef.current === ws) localWsRef.current = null;
    };
  }, [canOperateTimer, finalized]);

  const enviarALocalTimer = useCallback((command, payload = {}) => {
    const ws = localWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const localCmd = mapearComandoATimerLocal(command, payload);
    if (localCmd) {
      ws.send(JSON.stringify({ type: "COMMAND", command: localCmd }));
    }
  }, []);

  const ejecutarComandoTimer = useCallback(
    async (command, payload = {}, expectedVersionOverride = undefined) => {
      if (!canOperateTimer || finalized || !matchId) return null;
      setTimerBusy(true);
      try {
        const expectedVersion =
          expectedVersionOverride === undefined
            ? Number(match?.timer_version) || 0
            : expectedVersionOverride;
        const { data, error } = await supabase.rpc("timer_command", {
          p_match_id: matchId,
          p_command: command,
          p_payload: payload,
          p_expected_version: expectedVersion,
        });
        if (error) {
          console.error("timer_command:", error);
          const msg =
            error.code === "PGRST202" || error.code === "42883"
              ? "Falta aplicar la migración 0013_timer_en_vivo.sql en Supabase."
              : error.message || "No se pudo actualizar el timer.";
          setToast(msg);
          return null;
        }
        if (data?.server_now) {
          setServerOffsetMs(new Date(data.server_now).getTime() - Date.now());
        }
        if (data?.match) {
          syncMatchRow?.(data.match);
          setNowMs(Date.now());
        }
        if (data?.conflict) {
          setToast("Otro planillero actualizó el timer recién. Estado sincronizado.");
          return data;
        }
        if (data?.ok === false && data?.reason === "TIMEOUT_ACTIVE") {
          setToast("Hay un tiempo muerto activo. Cancelalo o esperá a que termine.");
          return data;
        }
        enviarALocalTimer(command, payload);
        return data;
      } finally {
        setTimerBusy(false);
      }
    },
    [
      canOperateTimer,
      finalized,
      matchId,
      match?.timer_version,
      syncMatchRow,
      setToast,
      enviarALocalTimer,
    ],
  );

  // Al llegar a 00:00 en la etapa actual mientras corre, el timer se pausa solo.
  useEffect(() => {
    if (!canOperateTimer || !match?.reloj_corriendo || timerEstado.restanteSeg > 0) return;
    ejecutarComandoTimer("PAUSE", {}, Number(match?.timer_version) || 0);
    setToast(`Se cumplió el tiempo de ${timerEstado.etiqueta}.`);
  }, [
    canOperateTimer,
    match?.reloj_corriendo,
    match?.timer_version,
    timerEstado.restanteSeg,
    timerEstado.etiqueta,
    ejecutarComandoTimer,
    setToast,
  ]);

  const cargarLogEventos = useCallback(async () => {
    if (!matchId) return;
    setCargandoEventos(true);
    const { data, error } = await supabase
      .from("match_events")
      .select("*")
      .eq("partido_id", matchId)
      .order("segundo_neto", { ascending: false })
      .order("creado_en", { ascending: false });
    if (!error && data) setEventos(data);
    setCargandoEventos(false);
  }, [matchId]);

  useEffect(() => {
    cargarLogEventos();
    if (finalized) return;
    const poll = setInterval(() => {
      cargarLogEventos();
    }, 60000);
    return () => clearInterval(poll);
  }, [cargarLogEventos, finalized]);

  // La planilla a pantalla completa bloquea el scroll del fondo, sincroniza
  // la Fullscreen API nativa del navegador y se cierra con Esc.
  useEffect(() => {
    if (!fullscreen) return;
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") cerrarPlanillaCompleta();
    };
    const onFullscreenChange = () => {
      const activeEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (activeEl) {
        nativeFullscreenRef.current = true;
      } else if (nativeFullscreenRef.current) {
        nativeFullscreenRef.current = false;
        setCompactToolsOpen(false);
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    return () => {
      document.body.style.overflow = overflowPrevio;
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
    };
  }, [fullscreen]);

  const registrarEvento = async ({
    jugadorId = null,
    equipoId = null,
    tipo,
    detalle,
    segOverride = null,
    periodoOverride = null,
    segundoPeriodoOverride = null,
  }) => {
    const seg = segOverride !== null ? segOverride : segundosNetos;
    const periodoEvento = periodoOverride !== null ? periodoOverride : Number(match.periodo) || 1;
    const segundoPeriodo =
      segundoPeriodoOverride !== null ? segundoPeriodoOverride : segundosPeriodo;
    const nuevo = {
      id: uid(),
      partido_id: matchId,
      jugador_id: jugadorId,
      equipo_id: equipoId,
      tipo,
      detalle,
      segundo_neto: seg,
      periodo: periodoEvento,
      segundo_periodo: segundoPeriodo,
      creado_en: new Date().toISOString(),
    };
    setEventos((prev) => [nuevo, ...prev]);
    const { error } = await supabase.from("match_events").insert(nuevo);
    if (error) {
      setEventos((prev) => prev.filter((e) => e.id !== nuevo.id));
      setToast("No se pudo registrar la incidencia en el minuto a minuto. Revisá la conexión.");
      return false;
    }
    return true;
  };

  if (!match) {
    return (
      <div>
        <BackBar
          onBack={() => (goBack ? goBack({ name: "matches" }) : setView({ name: "matches" }))}
          title="Partido"
        />
        <EmptyState text="Este partido ya no existe." />
      </div>
    );
  }

  const iniciarPrimerTiempo = async () => {
    if (!canOperateTimer || finalized || !puedeIniciarPrimerTiempo) return;
    if (!preMatchCompleto) {
      setToast(
        perms.canEditPreMatch
          ? "Completá planillero, árbitro, DTs y confirmá los jugadores ausentes antes de iniciar el partido."
          : "Falta completar los datos previos del partido desde la mesa del organizador.",
      );
      if (perms.canEditPreMatch) setPreMatchOpen(true);
      return;
    }
    const ahora = new Date();
    const horaReal = `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`;

    const setRes = await ejecutarComandoTimer("SET_STAGE", {
      stage: "FIRST_HALF",
      duration_seg: SEGUNDOS_POR_TIEMPO,
    });
    if (!setRes?.ok) return;
    await ejecutarComandoTimer("PLAY", {}, setRes.match?.timer_version);

    registrarEvento({
      tipo: "INICIO",
      detalle: `Inicio del 1er tiempo (${horaReal} hs)`,
      segOverride: 0,
      periodoOverride: 1,
      segundoPeriodoOverride: 0,
    });
    setToast(`1er tiempo iniciado a las ${horaReal} hs.`);
  };

  const toggleReloj = async () => {
    if (!canOperateTimer || finalized) return;
    if (timerEstado.timeoutActivo) {
      setToast("Hay un tiempo muerto activo. Cancelalo o esperá a que termine.");
      return;
    }
    if (!timerEstado.corriendo && timerEstado.restanteSeg <= 0) {
      setToast(`${timerEstado.etiqueta} en 00:00. Cambiá de etapa o reiniciá el timer.`);
      return;
    }
    await ejecutarComandoTimer(timerEstado.corriendo ? "PAUSE" : "PLAY");
  };

  const sumarTiempoReloj = async (deltaRestanteSeg) => {
    if (!canOperateTimer || finalized) return;
    await ejecutarComandoTimer("ADD_SECONDS", { delta: deltaRestanteSeg });
  };

  const cambiarEtapaTimer = async (stage, durationSeg) => {
    if (!canOperateTimer || finalized) return;
    if (pendiente && stage !== "WARMUP" && !preMatchCompleto) {
      setToast(
        perms.canEditPreMatch
          ? "Completá los datos previos del partido antes de iniciar."
          : "Falta completar los datos previos del partido desde la mesa del organizador.",
      );
      if (perms.canEditPreMatch) setPreMatchOpen(true);
      return;
    }
    if (pendiente && stage !== "WARMUP" && !officialSignaturesComplete) {
      setToast(
        perms.canEditPreMatch
          ? "Faltan las firmas obligatorias de árbitros, entrenadores y planillero."
          : "Faltan las firmas obligatorias antes de iniciar el partido.",
      );
      if (perms.canEditPreMatch) setOfficialSigsOpen(true);
      return;
    }
    const eraPendiente = pendiente;
    const res = await ejecutarComandoTimer("SET_STAGE", { stage, duration_seg: durationSeg });
    if (res?.ok && eraPendiente && stage === "FIRST_HALF") {
      const ahora = new Date();
      const horaReal = `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`;
      registrarEvento({
        tipo: "INICIO",
        detalle: `Inicio del 1er tiempo (${horaReal} hs)`,
        segOverride: 0,
        periodoOverride: 1,
        segundoPeriodoOverride: 0,
      });
    }
  };

  const reiniciarEtapaTimer = async () => {
    if (!canOperateTimer || finalized) return;
    await ejecutarComandoTimer("RESET_STAGE");
  };

  const cancelarTiempoMuerto = async () => {
    if (!canOperateTimer || finalized || !timerEstado.timeoutActivo) return;
    await ejecutarComandoTimer("CANCEL_TIMEOUT");
  };

  const finalizarPrimerTiempo = async () => {
    if (!canOperateTimer || !enCurso || periodo !== 1 || periodoEstado !== "en_curso") return;
    const actual = segundosNetos;
    const segPer = segundosPeriodo;
    const res = await ejecutarComandoTimer("SET_STAGE", { stage: "HALFTIME", duration_seg: 300 });
    if (!res?.ok) return;

    registrarEvento({
      tipo: "FIN_1T",
      detalle: "Fin del 1er tiempo",
      segOverride: actual,
      periodoOverride: 1,
      segundoPeriodoOverride: segPer,
    });
    setToast("1er tiempo finalizado. Entretiempo (05:00) listo.");
  };

  const iniciarSegundoTiempo = async () => {
    if (!canOperateTimer || !enCurso || periodo !== 1 || periodoEstado !== "finalizado") return;
    const actual = segundosNetos;
    const setRes = await ejecutarComandoTimer("SET_STAGE", {
      stage: "SECOND_HALF",
      duration_seg: SEGUNDOS_POR_TIEMPO,
    });
    if (!setRes?.ok) return;
    await ejecutarComandoTimer("PLAY", {}, setRes.match?.timer_version);

    registrarEvento({
      tipo: "INICIO_2T",
      detalle: "Inicio del 2do tiempo",
      segOverride: actual,
      periodoOverride: 2,
      segundoPeriodoOverride: 0,
    });
    setToast("2do tiempo iniciado.");
  };

  const reanudarSegundoTiempo = async () => {
    if (!canOperateTimer || !enCurso || periodo !== 2 || periodoEstado !== "finalizado") return;
    const actual = segundosNetos;
    const segPer = segundosPeriodo;
    const res = await ejecutarComandoTimer("PLAY");
    if (!res?.ok) return;

    registrarEvento({
      tipo: "REANUDACION_2T",
      detalle: "Reanudación del 2do tiempo",
      segOverride: actual,
      periodoOverride: 2,
      segundoPeriodoOverride: segPer,
    });
    setToast("2do tiempo reanudado.");
  };

  const puedeNuevoMinuto = juegoReanudadoParaMinuto(
    eventos,
    periodo,
    segundosPeriodo,
    timerEstado.timeoutActivo,
  );

  const pedirMinuto = async (teamId) => {
    if (!canOperateTimer || !periodoEnCurso) return;
    if (!puedeNuevoMinuto) {
      setToast(
        timerEstado.timeoutActivo
          ? "Ya hay un tiempo muerto en curso."
          : "El juego debe reanudarse antes de pedir un nuevo tiempo muerto.",
      );
      return;
    }
    const usados = minutosUsados(eventos, teamId, periodo);
    if (!puedePedirMinuto(eventos, teamId, periodo)) {
      setToast(
        `${teamName(db, teamId)} ya pidió sus ${MINUTOS_POR_EQUIPO} minutos en este tiempo.`,
      );
      return;
    }

    const seg = segundosNetos;
    const segundoPeriodo = segundosPeriodo;
    const ok = await registrarEvento({
      equipoId: teamId,
      tipo: "MINUTO",
      detalle: `Minuto solicitado (${usados + 1}/${MINUTOS_POR_EQUIPO} · ${periodoLabel(periodo)})`,
      segOverride: seg,
      periodoOverride: periodo,
      segundoPeriodoOverride: segundoPeriodo,
    });
    if (!ok) return;

    await ejecutarComandoTimer("START_TIMEOUT", { equipo_id: teamId, duration_seg: 60 });
    setToast(
      `Minuto solicitado por ${teamName(db, teamId)} (${usados + 1}/${MINUTOS_POR_EQUIPO}). Timer de 60s en marcha.`,
    );
  };

  const canEditMatchMeta = gestionaLiga || (canEdit && !finalized);
  const scoreA = matchScore(db, match.id, match.equipo_a_id);
  const scoreB = matchScore(db, match.id, match.equipo_b_id);
  const mvpsPartido = mvpsDelPartidoPorGenero(db, match.id);

  const getStat = (jugadorId) =>
    readStat(db.stats.find((st) => st.partido_id === matchId && st.jugador_id === jugadorId));

  const dorsalDe = (pl) =>
    db.stats.find((st) => st.partido_id === matchId && st.jugador_id === pl.id)?.dorsal ??
    pl.numero ??
    null;
  const otrosDe = (pl) =>
    db.players
      .filter((o) => o.equipo_id === pl.equipo_id && o.id !== pl.id)
      .map((o) => ({ nombre: o.nombre, dorsal: dorsalDe(o) }))
      .filter((o) => o.dorsal !== null);

  const setDorsal = (jugadorId, dorsal) =>
    commit((prev) => {
      const stats = [...prev.stats];
      const idx = stats.findIndex((st) => st.partido_id === matchId && st.jugador_id === jugadorId);
      if (idx === -1) {
        if (dorsal === null) return prev;
        stats.push({ ...emptyStat(matchId, jugadorId), dorsal });
      } else {
        stats[idx] = { ...readStat(stats[idx]), dorsal };
      }
      return { ...prev, stats };
    });

  const bump = (jugadorId, field, delta) => {
    if (finalized || pendiente || (!enRevision && timerEstado.etapa === "WARMUP")) return;
    const jugador = db.players.find((p) => p.id === jugadorId);
    if (!jugador) return;

    const teamPlayerIds = new Set(
      db.players.filter((p) => p.equipo_id === jugador.equipo_id).map((p) => p.id),
    );
    let teamPuntos = 0;
    let teamAsistencias = 0;
    for (const st of db.stats) {
      if (st.partido_id === matchId && teamPlayerIds.has(st.jugador_id)) {
        const r = readStat(st);
        teamPuntos += r.puntos;
        teamAsistencias += r.asistencias;
      }
    }

    if (field === "asistencias" && delta > 0 && teamAsistencias + delta > teamPuntos) {
      setToast(
        `No puede haber más asistencias (${teamAsistencias + delta}) que puntos del equipo (${teamPuntos}).`,
      );
      return;
    }

    if (field === "puntos" && delta < 0) {
      const cur = getStat(jugadorId);
      const nextPuntos = Math.max(0, cur.puntos + delta);
      const realDelta = nextPuntos - cur.puntos;
      if (realDelta < 0 && teamPuntos + realDelta < teamAsistencias) {
        setToast(
          `No podés restar el gol: el equipo tiene ${teamAsistencias} asistencia(s) y quedaría con ${teamPuntos + realDelta} punto(s). Restá una asistencia primero.`,
        );
        return;
      }
    }

    const actual = getStat(jugadorId);
    const valorActual =
      field === "puntos"
        ? actual.puntos
        : field === "tiros"
          ? actual.tiros - actual.puntos
          : Number(actual[field]) || 0;

    const willApply = delta > 0 || valorActual > 0;
    if (!enRevision && willApply) {
      const { tipo, texto } = eventoStat(field, delta);
      registrarEvento({
        jugadorId: jugador.id,
        equipoId: jugador.equipo_id,
        tipo,
        detalle: `${verNombre(jugador.nombre)} — ${texto}`,
      });
    }
    const statLabel = ACCIONES.find((a) => a.field === field)?.label || field;
    const revisionEntry =
      enRevision && willApply
        ? {
            id: uid(),
            jugador_id: jugadorId,
            equipo_id: jugador.equipo_id,
            jugador_nombre: verNombre(jugador.nombre),
            dorsal: dorsalDe(jugador),
            field,
            stat_label: statLabel,
            delta,
            creado_en: new Date().toISOString(),
          }
        : null;

    commit((prev) => {
      const stats = [...prev.stats];
      const idx = stats.findIndex((s) => s.partido_id === matchId && s.jugador_id === jugadorId);
      if (idx === -1 && delta < 0) return prev;
      const base = idx === -1 ? emptyStat(matchId, jugadorId) : readStat(stats[idx]);

      if (field === "puntos") {
        const puntos = Math.max(0, base.puntos + delta);
        const realDelta = puntos - base.puntos;
        base.puntos = puntos;
        base.tiros = Math.max(puntos, base.tiros + realDelta);
      } else if (field === "tiros") {
        base.tiros = Math.max(base.puntos, base.tiros + delta);
      } else {
        base[field] = Math.max(0, base[field] + delta);
      }

      if (delta > 0 && (field === "rojas" || (field === "amarillas" && base.amarillas >= 2))) {
        base.en_cancha = false;
        base.zona = null;
      }

      if (idx === -1) stats.push(base);
      else stats[idx] = base;

      if (!revisionEntry) return { ...prev, stats };
      return {
        ...prev,
        stats,
        matches: prev.matches.map((m) =>
          m.id === matchId
            ? {
                ...m,
                revision_cambios: [
                  ...(Array.isArray(m.revision_cambios) ? m.revision_cambios : []),
                  revisionEntry,
                ],
              }
            : m,
        ),
      };
    });
  };

  const revertirExpulsion = (jugadorId) => {
    if (finalized) return;
    let reingresoCancha = false;
    const jugador = db.players.find((x) => x.id === jugadorId);

    commit((prev) => {
      const stats = [...prev.stats];
      const idx = stats.findIndex((s) => s.partido_id === matchId && s.jugador_id === jugadorId);
      if (idx === -1) return prev;
      const base = readStat(stats[idx]);

      if (base.rojas > 0) {
        base.rojas = Math.max(0, base.rojas - 1);
      } else if (base.amarillas >= 2) {
        base.amarillas = Math.max(0, base.amarillas - 1);
      }

      if (!estaExpulsado(base)) {
        const adentro = stats
          .filter((st) => st.partido_id === matchId && st.en_cancha && st.jugador_id !== jugadorId)
          .map((st) => {
            const pl = prev.players.find((x) => x.id === st.jugador_id);
            return pl && pl.equipo_id === jugador?.equipo_id
              ? { zona: st.zona, sexo: pl.sexo }
              : null;
          })
          .filter(Boolean);

        if (adentro.length < EN_CANCHA) {
          base.en_cancha = true;
          base.zona = elegirZona(adentro, jugador?.sexo);
          reingresoCancha = true;
        }
      }

      stats[idx] = base;
      return { ...prev, stats };
    });

    if (jugador) {
      setToast(
        reingresoCancha
          ? `Expulsión revertida: ${verNombre(jugador.nombre)} vuelve a cancha.`
          : `Expulsión revertida: ${verNombre(jugador.nombre)} habilitado en banco (cancha completa).`,
      );
    }
  };

  const mandarABanca = (jugadorId) => {
    if (finalized) return;
    commit((prev) => ({
      ...prev,
      stats: prev.stats.map((st) =>
        st.partido_id === matchId && st.jugador_id === jugadorId
          ? { ...st, en_cancha: false, zona: null }
          : st,
      ),
    }));
  };

  const entrar = (
    jugadorId,
    saleId,
    zonaDestino = null,
    contarCambio = false,
    saleRefId = null,
  ) => {
    if (finalized) return;

    if (saleId || contarCambio) {
      const entraP = db.players.find((x) => x.id === jugadorId);
      const refSaleId = saleId || saleRefId;
      const saleP = refSaleId ? db.players.find((x) => x.id === refSaleId) : null;
      if (entraP) {
        registrarEvento({
          jugadorId: entraP.id,
          equipoId: entraP.equipo_id,
          tipo: "CAMBIO",
          detalle: saleP
            ? `Cambio: Entra ${verNombre(entraP.nombre)} por ${verNombre(saleP.nombre)}`
            : `Ingresa ${verNombre(entraP.nombre)}`,
        });
      }
    }

    commit((prev) => {
      const stats = [...prev.stats];
      const buscar = (pid) =>
        stats.findIndex((st) => st.partido_id === matchId && st.jugador_id === pid);
      const tocar = (pid, cambios) => {
        const i = buscar(pid);
        const base = i === -1 ? emptyStat(matchId, pid) : readStat(stats[i]);
        const nuevo = { ...base, ...cambios };
        if (i === -1) stats.push(nuevo);
        else stats[i] = nuevo;
      };
      const jugador = prev.players.find((x) => x.id === jugadorId);
      let zona = zonaDestino;

      if (saleId) {
        const i = buscar(saleId);
        zona = zona ?? (i === -1 ? null : (stats[i].zona ?? null));
        tocar(saleId, { en_cancha: false, zona: null });
      }
      if (!zona) {
        const adentro = stats
          .filter((st) => st.partido_id === matchId && st.en_cancha)
          .map((st) => {
            const pl = prev.players.find((x) => x.id === st.jugador_id);
            return pl && pl.equipo_id === jugador?.equipo_id
              ? { zona: st.zona, sexo: pl.sexo }
              : null;
          })
          .filter(Boolean);
        zona = elegirZona(adentro, jugador?.sexo);
      }

      tocar(jugadorId, { en_cancha: true, zona });
      const key = jugador?.equipo_id === match.equipo_a_id ? "cambios_a" : "cambios_b";
      const sumaCambio = Boolean(saleId) || contarCambio;
      const matches = sumaCambio
        ? prev.matches.map((m) => (m.id === matchId ? { ...m, [key]: (m[key] || 0) + 1 } : m))
        : prev.matches;
      return { ...prev, stats, matches };
    });
  };

  const rotarZonas = () => {
    if (finalized) return;
    commit((prev) => {
      const playerMap = new Map(prev.players.map((p) => [p.id, p]));
      const stats = prev.stats.map((st) => {
        if (st.partido_id !== matchId || !st.en_cancha) return st;
        const nuevaZona =
          st.zona === "ataque" ? "defensa" : st.zona === "defensa" ? "ataque" : st.zona;
        return { ...st, zona: nuevaZona };
      });

      // Si algún jugador en cancha había quedado sin zona válida, lo reubica en su equipo
      for (let i = 0; i < stats.length; i++) {
        const st = stats[i];
        if (st.partido_id !== matchId || !st.en_cancha) continue;
        if (st.zona === "ataque" || st.zona === "defensa") continue;
        const pl = playerMap.get(st.jugador_id);
        const adentro = stats
          .filter((x, idx) => idx !== i && x.partido_id === matchId && x.en_cancha)
          .map((x) => {
            const xp = playerMap.get(x.jugador_id);
            return xp && xp.equipo_id === pl?.equipo_id ? { zona: x.zona, sexo: xp.sexo } : null;
          })
          .filter(Boolean);
        stats[i] = { ...st, zona: elegirZona(adentro, pl?.sexo) };
      }

      return { ...prev, stats };
    });
    setToast("Rotación de zonas aplicada a ambos equipos (Ataque ⇄ Defensa).");
  };

  const moverZona = (jugadorId) => {
    if (finalized) return;
    commit((prev) => ({
      ...prev,
      stats: prev.stats.map((st) =>
        st.partido_id === matchId && st.jugador_id === jugadorId
          ? { ...st, zona: st.zona === "ataque" ? "defensa" : "ataque" }
          : st,
      ),
    }));
  };

  const setSexo = (jugadorId, sexo) => {
    if (!gestionaLiga) return;
    commit((prev) => ({
      ...prev,
      players: prev.players.map((x) => (x.id === jugadorId ? { ...x, sexo } : x)),
    }));
  };

  const ajustarCambios = (equipoKey, delta) => {
    if (finalized) return;
    commit((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === matchId
          ? {
              ...m,
              [`cambios_${equipoKey}`]: Math.max(0, (m[`cambios_${equipoKey}`] || 0) + delta),
            }
          : m,
      ),
    }));
  };

  const finalize = async () => {
    const segFinal = calcularSegundosActuales(match);
    const periodoFinal = Number(match.periodo) || 1;
    const segundoPeriodoFinal = Math.max(0, segFinal - (Number(match.periodo_base_segundos) || 0));
    if (!enRevision) {
      registrarEvento({
        tipo: "FIN",
        detalle:
          periodoFinal === 2 ? "Fin del 2do tiempo — final del partido" : "Final del partido",
        segOverride: segFinal,
        periodoOverride: periodoFinal,
        segundoPeriodoOverride: segundoPeriodoFinal,
      });
    }

    let remoteStats = null;
    try {
      const { data, error } = await supabase
        .from("stats")
        .select("jugador_id, puntos")
        .eq("partido_id", matchId);
      if (!error && Array.isArray(data)) remoteStats = data;
    } catch {
      // Si falla la red, se calcula con las stats locales
    }

    commit((prev) => {
      const target = prev.matches.find((m) => m.id === matchId);
      const scores = target
        ? calcularResultadoFinal({
            matchId,
            equipoAId: target.equipo_a_id,
            equipoBId: target.equipo_b_id,
            players: prev.players,
            localStats: prev.stats,
            remoteStats,
          })
        : { a: 0, b: 0 };

      return {
        ...prev,
        stats: prev.stats.map((st) =>
          st.partido_id === matchId
            ? {
                ...st,
                en_cancha: false,
                zona: null,
                dorsal:
                  st.dorsal ?? prev.players.find((pl) => pl.id === st.jugador_id)?.numero ?? null,
              }
            : st,
        ),
        matches: prev.matches.map((m) =>
          m.id === matchId
            ? {
                ...m,
                estado: "finalizado",
                periodo_estado: "finalizado",
                reloj_segundos: segFinal,
                reloj_corriendo: false,
                timeout_activo: false,
                timeout_equipo_id: null,
                timeout_inicio_en: null,
                timer_etapa: "FIN",
                timer_restante_seg: 0,
                resultado_equipo_a: scores.a,
                resultado_equipo_b: scores.b,
              }
            : m,
        ),
      };
    });
    enviarALocalTimer("PAUSE");
    setConfirmOpen(false);
    cerrarPlanillaCompleta();
  };

  const reabrir = () => {
    if (!gestionaLiga) {
      setToast("Solo el organizador o administrador puede reabrir un partido finalizado.");
      return;
    }
    commit((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => {
        if (m.id !== matchId) return m;
        const etapaReabierta = m.periodo === 2 ? "SECOND_HALF" : "FIRST_HALF";
        const guardadoEtapas = m.timer_etapas_restante?.[etapaReabierta];
        const jugadoEnPeriodo = Math.max(
          0,
          (m.reloj_segundos || 0) - (m.periodo_base_segundos || 0),
        );
        const restanteReabierto =
          typeof guardadoEtapas === "number" && guardadoEtapas > 0
            ? guardadoEtapas
            : Math.max(0, SEGUNDOS_POR_TIEMPO - jugadoEnPeriodo);
        return {
          ...m,
          estado: "en_revision",
          periodo_estado: m.periodo_estado === "finalizado" ? "en_curso" : m.periodo_estado,
          timer_etapa: m.timer_etapa === "FIN" ? etapaReabierta : m.timer_etapa,
          timer_restante_seg: m.timer_restante_seg === 0 ? restanteReabierto : m.timer_restante_seg,
        };
      }),
    }));
  };

  const reestablecerEstadisticas = async () => {
    if (!gestionaLiga || !matchId || resettingStats) return;
    setResettingStats(true);
    try {
      const { data, error } = await supabase.rpc("reset_match_stats", {
        p_match_id: matchId,
      });
      if (error) {
        console.error("reset_match_stats:", error);
        const msg =
          error.code === "PGRST202" || error.code === "42883"
            ? "Falta aplicar la migración 0016_reset_estadisticas_partido.sql en Supabase."
            : error.message || "No se pudieron reestablecer las estadísticas.";
        setToast(msg);
        return;
      }
      if (data?.match) syncMatchRow?.(data.match);
      clearMatchStats?.(matchId);
      setEventos([]);
      enviarALocalTimer("SET_STAGE", { stage: "WARMUP" });
      enviarALocalTimer("RESET_STAGE");
      setResetStatsOpen(false);
      cerrarPlanillaCompleta();
      setToast("Partido reestablecido a cero.");
    } finally {
      setResettingStats(false);
    }
  };

  const abrirPlanillaCompleta = () => {
    if (!canOperateAny || finalized) return;
    setVistaLog(false);
    setFullscreen(true);
    try {
      const root = document.documentElement;
      if (root.requestFullscreen) {
        Promise.resolve(root.requestFullscreen({ navigationUI: "hide" }))
          .then(() => {
            nativeFullscreenRef.current = true;
          })
          .catch(() => {});
      } else if (root.webkitRequestFullscreen) {
        root.webkitRequestFullscreen();
        nativeFullscreenRef.current = true;
      }
    } catch {
      // Fallback silencioso a pantalla completa CSS (ej. iOS Safari)
    }
  };

  const cerrarPlanillaCompleta = () => {
    nativeFullscreenRef.current = false;
    setCompactToolsOpen(false);
    setFullscreen(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        Promise.resolve(document.exitFullscreen()).catch(() => {});
      } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch {
      // Ignorar si ya salió de pantalla completa nativa
    }
  };

  return (
    <div className={fullscreen ? "live-planilla-fullscreen" : undefined}>
      {fullscreen && (
        <header className="live-planilla-fullscreen-topbar">
          <div className="live-planilla-fullscreen-topbar-inner mx-auto w-full max-w-[1500px] py-1.5">
            <button
              type="button"
              onClick={() => {
                setCompactToolsOpen(false);
                cerrarPlanillaCompleta();
              }}
              title="Salir de pantalla completa"
              className="topbar-salir font-mono-tech flex min-h-11 shrink-0 items-center gap-1 px-2.5 text-[11px] font-extrabold uppercase"
              style={{
                color: ACCENT_TEXT,
                background: INK,
                border: `1px solid ${ACCENT_LINE}`,
                cursor: "pointer",
              }}
            >
              <X size={15} />
              <span className="hidden sm:inline">Salir</span>
            </button>

            {/* Marcador centrado + Periodo */}
            <div className="topbar-score-group flex min-w-0 items-center justify-center gap-1.5 sm:gap-2">
              <div
                className="font-mono-tech tabular-nums flex shrink-0 items-center gap-2 px-3 py-1 text-base font-black sm:text-lg"
                style={{ border: `1px solid ${LINE}`, background: INK }}
              >
                <span
                  className="hidden max-w-[72px] truncate text-[10px] uppercase sm:inline"
                  style={{ color: COLOR_A.text }}
                >
                  {teamName(db, match.equipo_a_id)}
                </span>
                <span style={{ color: COLOR_A.text }}>{scoreA}</span>
                <span style={{ color: FAINT }}>:</span>
                <span style={{ color: COLOR_B.text }}>{scoreB}</span>
                <span
                  className="hidden max-w-[72px] truncate text-[10px] uppercase sm:inline"
                  style={{ color: COLOR_B.text }}
                >
                  {teamName(db, match.equipo_b_id)}
                </span>
              </div>

              <span
                className="font-mono-tech shrink-0 px-1.5 py-0.5 text-[10px] font-bold uppercase"
                style={{
                  color: primerTiempoFinalizado ? GOLD : ACCENT_TEXT,
                  border: `1px solid ${primerTiempoFinalizado ? GOLD : ACCENT_LINE}`,
                }}
              >
                {etiquetaPeriodo}
              </span>
            </div>

            {/* Controles esenciales 1-tap: Reloj/Iniciar + Minuto + Rotar */}
            <div className="topbar-controls-row flex shrink-0 items-center gap-1.5">
              {canOperateTimer && !finalized ? (
                timerEstado.timeoutActivo ? (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={cancelarTiempoMuerto}
                    title="Cancelar tiempo muerto"
                    className="font-mono-tech tabular-nums flex min-h-11 items-center justify-center gap-1.5 px-2.5 text-[11px] font-black uppercase"
                    style={{
                      color: GOLD,
                      background: WARNING_BG,
                      border: `1px solid ${GOLD}`,
                      cursor: timerBusy ? "wait" : "pointer",
                    }}
                  >
                    <Clock size={13} />
                    <span>{fmtRelojNeto(timerEstado.timeoutRestanteSeg)}</span>
                    <span>TM</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={toggleReloj}
                    title={timerEstado.corriendo ? "Pausar reloj" : "Iniciar / reanudar reloj"}
                    className="font-mono-tech tabular-nums flex min-h-11 items-center justify-center gap-1.5 px-2.5 text-xs font-black uppercase"
                    style={{
                      color: timerEstado.corriendo ? GOLD : ON_FLUOR,
                      background: timerEstado.corriendo ? WARNING_BG : FLUOR,
                      border: `1px solid ${timerEstado.corriendo ? GOLD : ACCENT_LINE}`,
                      cursor: timerBusy ? "wait" : "pointer",
                    }}
                  >
                    {timerEstado.corriendo ? <Pause size={14} /> : <Play size={14} />}
                    <span>{fmtRelojNeto(timerEstado.restanteSeg)}</span>
                  </button>
                )
              ) : (
                <span
                  className="font-mono-tech tabular-nums flex min-h-11 items-center justify-center gap-1.5 px-2.5 py-1 text-xs font-black"
                  style={{ color: TEXT, border: `1px solid ${LINE}`, background: INK }}
                  title={canOperateAny ? "Reloj controlado por Cronometrista" : undefined}
                >
                  <Clock size={12} style={{ color: timerEstado.corriendo ? ACCENT_TEXT : MUTED }} />
                  <span>{fmtRelojNeto(timerEstado.restanteSeg)}</span>
                </span>
              )}

              {canOperateTimer && !finalized && periodoEnCurso && (
                <button
                  type="button"
                  onClick={() => setTimeoutModalOpen(true)}
                  title="Solicitar tiempo muerto (minuto) para un equipo"
                  className="font-mono-tech flex min-h-11 shrink-0 items-center justify-center gap-1 px-2 text-[10px] font-extrabold uppercase"
                  style={{
                    color: GOLD,
                    background: timerEstado.timeoutActivo ? WARNING_BG : INK,
                    border: `1px solid ${GOLD}`,
                    cursor: "pointer",
                  }}
                >
                  <Clock size={13} />
                  <span>MINUTO</span>
                </button>
              )}

              {!perms.timerOnlyMode && canOperateAny && !finalized && (
                <button
                  type="button"
                  onClick={rotarZonas}
                  title="Rotar zonas (ataque ↔ defensa)"
                  className="font-mono-tech flex min-h-11 items-center justify-center gap-1 px-2.5 text-[11px] font-extrabold uppercase"
                  style={{
                    color: ACCENT_TEXT,
                    background: INK,
                    border: `1px solid ${ACCENT_LINE}`,
                    cursor: "pointer",
                  }}
                >
                  <Repeat size={14} />
                  <span>Rotar</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCompactToolsOpen((v) => !v)}
              aria-expanded={compactToolsOpen}
              title="Controles de reloj, minutos, TV y planilleros"
              aria-label="Herramientas del partido"
              className="topbar-tools font-mono-tech flex min-h-11 shrink-0 items-center justify-center gap-1 px-2.5 text-[11px] font-extrabold uppercase"
              style={{
                color: compactToolsOpen ? ON_FLUOR : TEXT,
                background: compactToolsOpen ? FLUOR : INK,
                border: `1px solid ${compactToolsOpen ? ACCENT_LINE : LINE}`,
                cursor: "pointer",
              }}
            >
              <SlidersHorizontal size={14} />
            </button>
          </div>
        </header>
      )}

      {!fullscreen && (
        <BackBar
          onBack={() => (goBack ? goBack({ name: "matches" }) : setView({ name: "matches" }))}
          right={
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                flexWrap: "wrap",
                gap: 8,
                minWidth: 0,
              }}
            >
              <span
                className="font-mono-tech"
                style={{
                  padding: "4px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                  background: finalized ? SURFACE : enRevision ? GOLD_SOFT : ACCENT_SOFT,
                  color: finalized ? MUTED : enRevision ? GOLD : ACCENT_TEXT,
                  border: `1px solid ${finalized ? LINE : enRevision ? GOLD : ACCENT_LINE}`,
                }}
              >
                {finalized
                  ? "FINALIZADO"
                  : enRevision
                    ? "EN REVISIÓN"
                    : pendiente
                      ? "POR INICIAR"
                      : primerTiempoFinalizado
                        ? "ENTRETIEMPO"
                        : "EN CURSO"}
              </span>
              {canEdit && (
                <a
                  href={buildPlanillasAppUrl(matchId, import.meta.env.VITE_PLANILLAS_URL)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (isAdmin || isLigaOrganizer) {
                      e.preventDefault();
                      openPlanillasWithSso({
                        matchId,
                        supabase,
                        baseUrl: import.meta.env.VITE_PLANILLAS_URL,
                      });
                    }
                  }}
                  title="Abrir app de firmas digitales para este partido"
                  className="font-mono-tech"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    minHeight: 33,
                    padding: "4px 10px",
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    textDecoration: "none",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                    boxSizing: "border-box",
                    color: ACCENT_TEXT,
                    background: INK,
                    border: `1px solid ${ACCENT_LINE}`,
                  }}
                >
                  <PenTool size={13} />
                  <span className="hidden sm:inline">FIRMAS DIGITALES</span>
                  <span className="sm:hidden">FIRMAS</span>
                </a>
              )}
              {gestionaLiga && finalized && (
                <button
                  type="button"
                  onClick={reabrir}
                  title="Reabrir para editar estadísticas"
                  className="font-mono-tech"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 33,
                    padding: "4px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                    color: ON_FLUOR,
                    background: FLUOR,
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  <Unlock size={13} /> REABRIR
                </button>
              )}
              {canManageQr && (
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  title="Generar QRs para planilleros y cronometrista"
                  aria-label="Generar QRs de mesa"
                  className="font-mono-tech"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 33,
                    padding: "4px 8px",
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    color: ACCENT_TEXT,
                    background: INK,
                    border: `1px solid ${ACCENT_LINE}`,
                    cursor: "pointer",
                  }}
                >
                  <QrCode size={14} />
                  <span className="hide-mobile">QR Mesa</span>
                </button>
              )}
              {canOperateAny && !finalized && (
                <button
                  type="button"
                  onClick={abrirPlanillaCompleta}
                  title="Ver la planilla en pantalla completa"
                  aria-label="Ver la planilla en pantalla completa"
                  className="font-mono-tech"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 33,
                    padding: "4px 8px",
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    color: ACCENT_TEXT,
                    background: INK,
                    border: `1px solid ${ACCENT_LINE}`,
                    cursor: "pointer",
                  }}
                >
                  <Maximize2 size={14} />
                  <span className="hide-mobile">Pantalla completa</span>
                </button>
              )}
              {canEditMatchMeta && (
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  title="Editar datos del partido"
                  style={{
                    padding: 8,
                    background: SURFACE,
                    color: TEXT,
                    border: `1px solid ${LINE}`,
                    cursor: "pointer",
                  }}
                >
                  <Pencil size={15} />
                </button>
              )}
              {gestionaLiga && (
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  title="Borrar partido"
                  style={{
                    padding: 8,
                    background: "transparent",
                    border: `1px solid ${LINE}`,
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={15} color={RED} />
                </button>
              )}
            </div>
          }
        />
      )}

      {!fullscreen && (
        <div
          className="live-scoreboard"
          style={{ marginBottom: 16, border: `1px solid ${LINE}`, background: SURFACE }}
        >
          <div
            className="font-mono-tech"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: `1px solid ${LINE}`,
              padding: "6px 16px",
              fontSize: 11,
              color: MUTED,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Calendar size={12} /> {fmtFecha(match.fecha)} {match.hora ? `· ${match.hora}` : ""}
            </span>
            {match.lugar && (
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <MapPin size={12} /> {match.lugar}
              </span>
            )}
            {match.planillero_nombre && (
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <User size={12} /> PLANILLERO: {match.planillero_nombre}
              </span>
            )}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto 1fr",
              alignItems: "center",
              gap: 12,
              padding: "14px 16px",
            }}
          >
            <div style={{ textAlign: "left", minWidth: 0 }}>
              <p
                className="live-score-team font-display"
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  fontSize: 20,
                  fontWeight: 900,
                  textTransform: "uppercase",
                  color: COLOR_A.text,
                }}
              >
                {teamName(db, match.equipo_a_id)}
              </p>
            </div>
            <div
              className="live-score font-mono-tech tabular-nums"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                border: `1px solid ${LINE}`,
                background: INK,
                padding: "6px 16px",
              }}
            >
              <span
                className="live-score-num"
                style={{ fontSize: 36, fontWeight: 900, color: TEXT, lineHeight: 1 }}
              >
                {scoreA}
              </span>
              <span style={{ fontSize: 16, fontWeight: 700, color: FAINT }}>:</span>
              <span
                className="live-score-num"
                style={{ fontSize: 36, fontWeight: 900, color: TEXT, lineHeight: 1 }}
              >
                {scoreB}
              </span>
            </div>
            <div style={{ textAlign: "right", minWidth: 0 }}>
              <p
                className="live-score-team font-display"
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  fontSize: 20,
                  fontWeight: 900,
                  textTransform: "uppercase",
                  color: COLOR_B.text,
                }}
              >
                {teamName(db, match.equipo_b_id)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PANEL DE TIMER EN VIVO, ETAPAS, MINUTOS Y CONTROLES */}
      {!fullscreen && (
        <div
          className="live-clock-panel"
          style={{
            marginBottom: 16,
            border: `1px solid ${timerEstado.timeoutActivo ? GOLD : periodoEnCurso || timerEstado.corriendo ? ACCENT_LINE : LINE}`,
            background: SURFACE,
            padding: "12px 16px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div
                style={{
                  border: `1px solid ${timerEstado.timeoutActivo ? GOLD : LINE}`,
                  background: INK,
                  padding: "6px 14px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Clock
                  size={16}
                  color={
                    timerEstado.timeoutActivo ? GOLD : timerEstado.corriendo ? ACCENT_TEXT : MUTED
                  }
                />
                <span
                  className="font-mono-tech tabular-nums"
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    color: timerEstado.timeoutActivo
                      ? GOLD
                      : timerEstado.corriendo
                        ? ACCENT_TEXT
                        : TEXT,
                    lineHeight: 1,
                  }}
                >
                  {fmtRelojNeto(
                    timerEstado.timeoutActivo
                      ? timerEstado.timeoutRestanteSeg
                      : timerEstado.restanteSeg,
                  )}
                </span>
                <span
                  className="font-mono-tech"
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: timerEstado.corriendo ? ACCENT_TEXT : GOLD,
                  }}
                >
                  {estadoRelojTexto}
                </span>
              </div>

              <span
                className="font-mono-tech"
                style={{
                  padding: "4px 8px",
                  fontSize: 10,
                  fontWeight: 800,
                  color: primerTiempoFinalizado ? GOLD : ACCENT_TEXT,
                  border: `1px solid ${primerTiempoFinalizado ? GOLD : ACCENT_LINE}`,
                }}
              >
                {timerEstado.etiqueta}
              </span>

              {esEtapaDeJuego(timerEstado.etapa) && (
                <span
                  className="clock-meta font-mono-tech tabular-nums"
                  style={{ fontSize: 10, color: MUTED }}
                >
                  NETO {fmtRelojNeto(segundosPeriodo)} · ACUM. {fmtRelojNeto(segundosNetos)}
                </span>
              )}

              <span
                className="clock-meta font-mono-tech"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 10,
                  fontWeight: 700,
                  color: realtimeOk ? ACCENT_TEXT : MUTED,
                }}
                title={
                  timerEstado.actualizadoPor
                    ? `Último cambio: ${timerEstado.actualizadoPor}`
                    : "Sincronización en tiempo real"
                }
              >
                <Radio size={11} />
                {realtimeOk ? "SYNC VIVO" : "CONECTANDO"}
              </span>

              {match.hora_inicio_real && (
                <span className="clock-meta font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                  INICIO REAL: <strong style={{ color: TEXT }}>{match.hora_inicio_real} HS</strong>
                </span>
              )}
            </div>

            {canOperateTimer && !finalized && (
              <div
                className="live-clock-controls"
                style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
              >
                {timerEstado.timeoutActivo ? (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={cancelarTiempoMuerto}
                    className="font-mono-tech"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "8px 12px",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: timerBusy ? "wait" : "pointer",
                      background: WARNING_BG,
                      color: GOLD,
                      border: `1px solid ${GOLD}`,
                    }}
                  >
                    CANCELAR TIEMPO MUERTO
                    {timerEstado.timeoutEquipoId
                      ? ` (${teamName(db, timerEstado.timeoutEquipoId)})`
                      : ""}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={toggleReloj}
                    className="font-mono-tech"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "8px 12px",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: timerBusy ? "wait" : "pointer",
                      background: timerEstado.corriendo ? WARNING_BG : FLUOR,
                      color: timerEstado.corriendo ? GOLD : ON_FLUOR,
                      border: `1px solid ${timerEstado.corriendo ? GOLD : LINE}`,
                    }}
                  >
                    {timerEstado.corriendo ? (
                      <>
                        <Pause size={14} /> PAUSAR
                      </>
                    ) : (
                      <>
                        <Play size={14} />{" "}
                        {timerEstado.etapa === "WARMUP" ? "PLAY TIMER" : "REANUDAR"}
                      </>
                    )}
                  </button>
                )}

                {[
                  { label: "+1m", seg: 60 },
                  { label: "+5m", seg: 300 },
                  { label: "+10m", seg: 600 },
                  { label: "+10s", seg: 10 },
                  { label: "-10s", seg: -10 },
                ].map((adj) => (
                  <button
                    key={adj.label}
                    type="button"
                    disabled={timerBusy}
                    onClick={() => sumarTiempoReloj(adj.seg)}
                    className="font-mono-tech tabular-nums"
                    style={{
                      padding: "8px 9px",
                      fontSize: 11,
                      fontWeight: 800,
                      background: INK,
                      color: TEXT,
                      border: `1px solid ${LINE}`,
                      cursor: timerBusy ? "wait" : "pointer",
                    }}
                  >
                    {adj.label}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={timerBusy}
                  onClick={reiniciarEtapaTimer}
                  title="Reiniciar etapa actual del timer"
                  className="font-mono-tech"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "8px 9px",
                    fontSize: 11,
                    fontWeight: 800,
                    background: INK,
                    color: MUTED,
                    border: `1px solid ${LINE}`,
                    cursor: timerBusy ? "wait" : "pointer",
                  }}
                >
                  <RotateCcw size={13} />
                </button>

                {puedeIniciarPrimerTiempo ? (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={iniciarPrimerTiempo}
                    style={{
                      ...btnPrimary,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "10px 14px",
                    }}
                  >
                    <Play size={15} /> INICIAR 1ER TIEMPO
                  </button>
                ) : periodoEnCurso && periodo === 1 ? (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={finalizarPrimerTiempo}
                    className="font-mono-tech"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "8px 12px",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: timerBusy ? "wait" : "pointer",
                      background: GOLD_SOFT,
                      color: GOLD,
                      border: `1px solid ${GOLD}`,
                    }}
                  >
                    FINALIZAR 1ER TIEMPO
                  </button>
                ) : periodoEnCurso && periodo === 2 ? (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={() => setConfirmOpen(true)}
                    className="font-mono-tech"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "8px 12px",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: timerBusy ? "wait" : "pointer",
                      background: DANGER_BG,
                      color: RED,
                      border: `1px solid ${RED}`,
                    }}
                  >
                    FINALIZAR 2DO TIEMPO
                  </button>
                ) : puedeIniciarSegundoTiempo ? (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={iniciarSegundoTiempo}
                    style={{
                      ...btnPrimary,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "10px 14px",
                    }}
                  >
                    <Play size={15} /> INICIAR 2DO TIEMPO
                  </button>
                ) : puedeReanudarSegundoTiempo ? (
                  <button
                    type="button"
                    disabled={timerBusy}
                    onClick={reanudarSegundoTiempo}
                    style={{
                      ...btnPrimary,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "10px 14px",
                    }}
                  >
                    <Play size={15} /> REANUDAR 2DO TIEMPO
                  </button>
                ) : null}
              </div>
            )}
          </div>

          {canOperateTimer && !finalized && (
            <div
              style={{
                marginTop: 10,
                paddingTop: 10,
                borderTop: `1px solid ${LINE}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span
                  className="font-mono-tech"
                  style={{ fontSize: 10, fontWeight: 800, color: MUTED, letterSpacing: "0.06em" }}
                >
                  ETAPA TIMER:
                </span>
                {TIMER_STAGES.map((st) => {
                  const active = timerEstado.etapa === st.id;
                  const remStage = active ? timerEstado.restanteSeg : restanteDeEtapa(match, st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={timerBusy}
                      onClick={() => cambiarEtapaTimer(st.id, st.duracionSeg)}
                      className="font-mono-tech tabular-nums"
                      style={{
                        padding: "5px 9px",
                        fontSize: 10,
                        fontWeight: 800,
                        cursor: timerBusy ? "wait" : "pointer",
                        background: active ? FLUOR : INK,
                        color: active ? ON_FLUOR : MUTED,
                        border: `1px solid ${active ? ACCENT_LINE : LINE}`,
                      }}
                    >
                      {st.short} · {fmtRelojNeto(remStage)}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}${window.location.pathname}?tv=${matchId}`;
                    window.open(url, "estadistik-tv", "noopener,noreferrer,width=1280,height=720");
                  }}
                  title="Abrir Modo TV en ventana emergente (sincronizado por Internet, ideal para HDMI)"
                  aria-label="Abrir Timer TV en ventana emergente"
                  className="font-mono-tech"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "5px 9px",
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                    background: INK,
                    color: ACCENT_TEXT,
                    border: `1px solid ${ACCENT_LINE}`,
                  }}
                >
                  <ExternalLink size={12} /> TIMER TV
                </button>
              </div>
            </div>
          )}

          {canOperateTimer && !finalized && periodoEnCurso && (
            <div
              className="live-minute-row"
              style={{
                marginTop: 12,
                paddingTop: 12,
                borderTop: `1px solid ${LINE}`,
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <span
                className="font-mono-tech"
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  color: MUTED,
                }}
              >
                MINUTOS (TIEMPOS MUERTOS) · {periodoCorto(periodo)}
              </span>
              {[
                { key: "a", id: match.equipo_a_id, color: COLOR_A },
                { key: "b", id: match.equipo_b_id, color: COLOR_B },
              ].map(({ key, id, color }) => {
                const usados = minutosUsados(eventos, id, periodo);
                const agotado = usados >= MINUTOS_POR_EQUIPO;
                const bloqueado = agotado || !puedeNuevoMinuto;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={bloqueado}
                    onClick={() => pedirMinuto(id)}
                    title={
                      agotado
                        ? "Sin minutos disponibles en este tiempo"
                        : !puedeNuevoMinuto
                          ? "Reanudá el juego antes de pedir otro tiempo muerto"
                          : "Registrar tiempo muerto de 1 minuto"
                    }
                    className="font-mono-tech"
                    style={{
                      minHeight: 44,
                      maxWidth: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "0 12px",
                      fontSize: 11,
                      fontWeight: 800,
                      textTransform: "uppercase",
                      cursor: bloqueado ? "default" : "pointer",
                      opacity: bloqueado ? 0.45 : 1,
                      border: `1px solid ${bloqueado ? LINE : color.ring}`,
                      background: bloqueado ? INK : color.bg,
                      color: bloqueado ? MUTED : color.text,
                    }}
                  >
                    <Clock size={14} />
                    <span>MINUTO {key.toUpperCase()}</span>
                    <span className="tabular-nums" style={{ color: agotado ? MUTED : ACCENT_TEXT }}>
                      {usados}/{MINUTOS_POR_EQUIPO}
                    </span>
                    <span
                      className="minute-team-name"
                      style={{
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        fontSize: 9,
                        fontWeight: 700,
                        color: MUTED,
                      }}
                    >
                      {teamName(db, id)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SELECTOR DE VISTA: PLANILLA DE EQUIPOS vs LOG MINUTO A MINUTO */}
      {!fullscreen && (
        <div style={{ marginBottom: 14, display: "flex", gap: 4 }}>
          <button
            type="button"
            onClick={() => setVistaLog(false)}
            className="font-mono-tech"
            style={{
              flex: 1,
              padding: "9px 12px",
              fontSize: 11,
              fontWeight: 800,
              textTransform: "uppercase",
              cursor: "pointer",
              background: !vistaLog ? FLUOR : SURFACE,
              color: !vistaLog ? ON_FLUOR : MUTED,
              border: `1px solid ${LINE}`,
            }}
          >
            PLANILLA Y JUGADORES
          </button>
          <button
            type="button"
            onClick={() => {
              setVistaLog(true);
              cargarLogEventos();
            }}
            className="font-mono-tech"
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              padding: "9px 12px",
              fontSize: 11,
              fontWeight: 800,
              textTransform: "uppercase",
              cursor: "pointer",
              background: vistaLog ? FLUOR : SURFACE,
              color: vistaLog ? ON_FLUOR : MUTED,
              border: `1px solid ${LINE}`,
            }}
          >
            <Activity size={14} /> MINUTO A MINUTO ({eventos.length})
          </button>
        </div>
      )}

      {vistaLog ? (
        <div style={cardStyle}>
          <div
            style={{
              borderBottom: `1px solid ${LINE}`,
              padding: "12px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span
              className="font-mono-tech"
              style={{ fontSize: 11, fontWeight: 800, color: ACCENT_TEXT }}
            >
              CRÓNICA DEL PARTIDO · AUTO-REFRESH 60S
            </span>
            <button
              type="button"
              onClick={cargarLogEventos}
              disabled={cargandoEventos}
              style={{ ...btnGhost, padding: "5px 10px", fontSize: 10 }}
            >
              {cargandoEventos ? "ACTUALIZANDO..." : "ACTUALIZAR"}
            </button>
          </div>
          {(revisionCambios.length > 0 || enRevision) && (
            <div style={{ padding: "12px 16px", borderBottom: `1px solid ${LINE}` }}>
              <RevisionChangesDrawer
                cambios={revisionCambios}
                open={revisionChangesOpen}
                onToggle={() => setRevisionChangesOpen((v) => !v)}
                teamAId={match.equipo_a_id}
                teamAName={teamName(db, match.equipo_a_id)}
                teamBName={teamName(db, match.equipo_b_id)}
              />
            </div>
          )}
          {eventos.length === 0 ? (
            <div style={{ padding: 20 }}>
              <EmptyState
                text={
                  pendiente
                    ? "El partido aún no fue iniciado manualmente."
                    : "Todavía no hay incidencias registradas en el cronómetro."
                }
              />
            </div>
          ) : (
            <div>
              {eventosAgrupados.map((ev, i) => {
                const esA = ev.equipo_id === match.equipo_a_id;
                const esB = ev.equipo_id === match.equipo_b_id;
                const esNeutral = !esA && !esB;
                const evPeriodo = Number(ev.periodo) || 1;
                const segPeriodo = segundosDeEvento(ev);
                const minDisplay = minutoDe(segPeriodo);
                const esMinuto = ev.tipo === "MINUTO";
                const esGol = ev.tipo === "PUNTOS";
                const minutoBg = esA ? COLOR_A.bg : esB ? COLOR_B.bg : GOLD_SOFT;
                const minutoBorder = esA ? COLOR_A.ring : esB ? COLOR_B.ring : GOLD;
                return (
                  <div
                    key={ev.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 12px",
                      borderBottom:
                        i === eventosAgrupados.length - 1 ? "none" : `1px solid ${LINE}`,
                      background: esMinuto ? minutoBg : esGol ? ACCENT_SOFT : "transparent",
                    }}
                  >
                    {/* Izquierda: Equipo Local (A) */}
                    <div style={{ minWidth: 0, textAlign: "right" }}>
                      {esA && (
                        <>
                          <p
                            className="font-mono-tech"
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              textTransform: "uppercase",
                              color: COLOR_A.text,
                            }}
                          >
                            {teamName(db, ev.equipo_id)}
                          </p>
                          <p
                            style={{
                              fontSize: 13,
                              fontWeight: esGol || esMinuto ? 800 : 600,
                              color: esGol ? ACCENT_TEXT : esMinuto ? COLOR_A.text : TEXT,
                            }}
                          >
                            {ev.detalle}
                          </p>
                          {esGol && ev.asistenciaDetalle && (
                            <p
                              className="font-mono-tech"
                              style={{
                                fontSize: 11,
                                color: MUTED,
                                marginTop: 2,
                              }}
                            >
                              ↳ {ev.asistenciaDetalle}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Centro: Minuto y, si es neutral, incidencia debajo en blanco */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <div
                        className="font-mono-tech tabular-nums"
                        style={{
                          minWidth: 70,
                          textAlign: "center",
                          border: `1px solid ${esMinuto ? minutoBorder : esGol ? ACCENT_LINE : LINE}`,
                          background: INK,
                          padding: "4px 6px",
                        }}
                      >
                        <div style={{ fontSize: 9, fontWeight: 700, color: MUTED }}>
                          {periodoCorto(evPeriodo)}
                        </div>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 900,
                            color: esMinuto ? minutoBorder : ACCENT_TEXT,
                          }}
                        >
                          {minDisplay}
                        </div>
                        <div style={{ fontSize: 9, color: MUTED }}>{fmtRelojNeto(segPeriodo)}</div>
                      </div>
                      {esNeutral && (
                        <p
                          className="font-mono-tech"
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            textAlign: "center",
                            color: "#FFFFFF",
                            background: "#181C24",
                            border: `1px solid ${LINE}`,
                            padding: "3px 8px",
                          }}
                        >
                          {ev.detalle}
                        </p>
                      )}
                    </div>

                    {/* Derecha: Equipo Visitante (B) */}
                    <div style={{ minWidth: 0, textAlign: "left" }}>
                      {esB && (
                        <>
                          <p
                            className="font-mono-tech"
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              textTransform: "uppercase",
                              color: COLOR_B.text,
                            }}
                          >
                            {teamName(db, ev.equipo_id)}
                          </p>
                          <p
                            style={{
                              fontSize: 13,
                              fontWeight: esGol || esMinuto ? 800 : 600,
                              color: esGol ? ACCENT_TEXT : esMinuto ? COLOR_B.text : TEXT,
                            }}
                          >
                            {ev.detalle}
                          </p>
                          {esGol && ev.asistenciaDetalle && (
                            <p
                              className="font-mono-tech"
                              style={{
                                fontSize: 11,
                                color: MUTED,
                                marginTop: 2,
                              }}
                            >
                              ↳ {ev.asistenciaDetalle}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : enRevision ? (
        <RevisionMatchPanel
          teamA={db.teams.find((t) => t.id === match.equipo_a_id)}
          teamB={db.teams.find((t) => t.id === match.equipo_b_id)}
          playersA={db.players.filter((p) => p.equipo_id === match.equipo_a_id)}
          playersB={db.players.filter((p) => p.equipo_id === match.equipo_b_id)}
          scoreA={scoreA}
          scoreB={scoreB}
          getStat={getStat}
          getDorsal={dorsalDe}
          noJuegaMap={noJuegaMap}
          bump={bump}
          canEdit={perms.canEditAny && gestionaLiga}
          revisionCambios={revisionCambios}
          onFinalize={finalize}
        />
      ) : (
        <>
          {(onlineOperators.length > 0 || qrSession?.isQrSession) && (
            <div
              className="font-mono-tech"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                marginBottom: 12,
                padding: "8px 12px",
                border: `1px solid ${LINE}`,
                background: SURFACE,
                fontSize: 11,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span style={{ color: MUTED, fontWeight: 700 }}>
                  OPERADORES ({onlineOperators.length || 1}):
                </span>
                {onlineOperators.map((op, idx) => (
                  <span
                    key={`${op.scope}-${idx}`}
                    style={{
                      padding: "2px 7px",
                      border: `1px solid ${ACCENT_LINE}`,
                      background: ACCENT_SOFT,
                      color: ACCENT_TEXT,
                      fontSize: 10,
                      fontWeight: 800,
                    }}
                  >
                    ● {op.label || op.scope.toUpperCase()}
                  </span>
                ))}
              </div>
              {qrSession?.isQrSession && (
                <span style={{ color: ACCENT_TEXT, fontWeight: 800 }}>
                  {QR_SCOPES[qrSession.qrScope]?.description || "SESIÓN QR ACTIVA"}
                </span>
              )}
            </div>
          )}

          {!fullscreen && canOperateAny && enCurso && !perms.timerOnlyMode && (
            <p
              className="live-tip font-mono-tech"
              style={{ marginBottom: 12, fontSize: 11, color: MUTED }}
            >
              [TIP] TOCÁ UN JUGADOR EN CANCHA Y LUEGO LA ACCIÓN EN EL PAD INFERIOR. TOCÁ
              &quot;CAMBIO&quot; EN CANCHA PARA ENVIARLO AL BANCO Y ELEGIR SU REEMPLAZO.
            </p>
          )}

          {canOperateAny && finalized && !gestionaLiga && (
            <div
              className="font-mono-tech"
              style={{
                marginBottom: 14,
                border: `1px solid ${GOLD}`,
                background: GOLD_SOFT,
                padding: "10px 14px",
                fontSize: 11,
                color: GOLD,
              }}
            >
              [PARTIDO CERRADO] ESTA PLANILLA YA FUE FINALIZADA. SI NECESITÁS REABRIRLA PARA
              CORREGIR ALGÚN DATO, PEDISELO AL ORGANIZADOR DE LA LIGA O AL ADMINISTRADOR.
            </div>
          )}

          {perms.timerOnlyMode ? (
            <div
              style={{
                border: `1px solid ${LINE}`,
                background: SURFACE,
                padding: 18,
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <span
                  className="font-mono-tech"
                  style={{ fontSize: 11, fontWeight: 800, color: ACCENT_TEXT }}
                >
                  MESA DE TIEMPO · CRONOMETRISTA
                </span>
                <span
                  className="font-mono-tech"
                  style={{ fontSize: 11, fontWeight: 700, color: MUTED }}
                >
                  {timerEstado.etiqueta} · {etiquetaPeriodo}
                </span>
              </div>

              <div
                className="font-mono-tech tabular-nums"
                style={{
                  fontSize: "clamp(42px, 10vw, 64px)",
                  fontWeight: 900,
                  textAlign: "center",
                  letterSpacing: "0.04em",
                  color: timerEstado.timeoutActivo
                    ? GOLD
                    : timerEstado.corriendo
                      ? ACCENT_TEXT
                      : TEXT,
                  padding: "12px 0",
                  background: INK,
                  border: `1px solid ${LINE}`,
                }}
              >
                {timerEstado.timeoutActivo
                  ? `${fmtRelojNeto(timerEstado.timeoutRestanteSeg)} TM`
                  : fmtRelojNeto(timerEstado.restanteSeg)}
              </div>

              {!finalized && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {timerEstado.timeoutActivo ? (
                      <button
                        type="button"
                        disabled={timerBusy}
                        onClick={cancelarTiempoMuerto}
                        className="font-mono-tech"
                        style={{
                          gridColumn: "1 / -1",
                          minHeight: 54,
                          background: WARNING_BG,
                          color: GOLD,
                          border: `1px solid ${GOLD}`,
                          fontSize: 14,
                          fontWeight: 900,
                          cursor: timerBusy ? "wait" : "pointer",
                        }}
                      >
                        CANCELAR TIEMPO MUERTO
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={timerBusy}
                        onClick={toggleReloj}
                        className="font-mono-tech"
                        style={{
                          gridColumn: "1 / -1",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 10,
                          minHeight: 56,
                          background: timerEstado.corriendo ? WARNING_BG : FLUOR,
                          color: timerEstado.corriendo ? GOLD : ON_FLUOR,
                          border: `1px solid ${timerEstado.corriendo ? GOLD : ACCENT_LINE}`,
                          fontSize: 15,
                          fontWeight: 900,
                          cursor: timerBusy ? "wait" : "pointer",
                        }}
                      >
                        {timerEstado.corriendo ? <Pause size={18} /> : <Play size={18} />}
                        <span>{timerEstado.corriendo ? "PAUSAR RELOJ" : "INICIAR RELOJ"}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={timerBusy || !periodoEnCurso}
                      onClick={() => setTimeoutModalOpen(true)}
                      className="font-mono-tech"
                      style={{
                        gridColumn: "1 / -1",
                        minHeight: 48,
                        background: INK,
                        color: periodoEnCurso ? GOLD : MUTED,
                        border: `1px solid ${periodoEnCurso ? GOLD : LINE}`,
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: periodoEnCurso ? "pointer" : "not-allowed",
                      }}
                    >
                      MINUTO (TM)
                    </button>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {[
                      ["-1m", -60],
                      ["-10s", -10],
                      ["+10s", 10],
                      ["+1m", 60],
                    ].map(([lbl, delta]) => (
                      <button
                        key={lbl}
                        type="button"
                        disabled={timerBusy}
                        onClick={() => ejecutarComandoTimer("ADD_SECONDS", { delta })}
                        className="font-mono-tech"
                        style={{
                          flex: "1 1 70px",
                          minHeight: 44,
                          background: INK,
                          color: TEXT,
                          border: `1px solid ${LINE}`,
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: timerBusy ? "wait" : "pointer",
                        }}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {TIMER_STAGES.map((st) => {
                      const active = timerEstado.etapa === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          disabled={timerBusy}
                          onClick={() => cambiarEtapaTimer(st.id, st.duracionSeg)}
                          className="font-mono-tech"
                          style={{
                            flex: "1 1 110px",
                            minHeight: 44,
                            background: active ? FLUOR : INK,
                            color: active ? ON_FLUOR : MUTED,
                            border: `1px solid ${active ? ACCENT_LINE : LINE}`,
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: timerBusy ? "wait" : "pointer",
                          }}
                        >
                          {st.short}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              {lockedTab ? (
                <div
                  className="font-display"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    marginBottom: 12,
                    padding: "10px 14px",
                    border: `1px solid ${(lockedTab === "a" ? COLOR_A : COLOR_B).ring}`,
                    background: (lockedTab === "a" ? COLOR_A : COLOR_B).bg,
                    color: (lockedTab === "a" ? COLOR_A : COLOR_B).text,
                    fontWeight: 800,
                    textTransform: "uppercase",
                  }}
                >
                  <span>
                    {teamName(db, lockedTab === "a" ? match.equipo_a_id : match.equipo_b_id)}
                  </span>
                  <span className="font-mono-tech" style={{ fontSize: 10 }}>
                    {lockedTab === "a" ? "PLANILLERO LOCAL" : "PLANILLERO VISITANTE"}
                  </span>
                </div>
              ) : (
                <div role="tablist" style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                  {[
                    ["a", match.equipo_a_id, COLOR_A],
                    ["b", match.equipo_b_id, COLOR_B],
                  ].map(([k, tid, col]) => (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === k}
                      onClick={() => setTab(k)}
                      className="font-display"
                      style={{
                        flex: 1,
                        minWidth: 0,
                        minHeight: 44,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        padding: "0 10px",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        cursor: "pointer",
                        border: activeTab === k ? `1px solid ${col.ring}` : `1px solid ${LINE}`,
                        background: activeTab === k ? col.bg : SURFACE,
                        color: activeTab === k ? col.text : MUTED,
                      }}
                    >
                      {teamName(db, tid)}
                    </button>
                  ))}
                </div>
              )}

              <LiveTeamPanel
                key={activeTab === "a" ? match.equipo_a_id : match.equipo_b_id}
                db={db}
                match={match}
                teamId={activeTab === "a" ? match.equipo_a_id : match.equipo_b_id}
                equipoKey={activeTab}
                color={activeTab === "a" ? COLOR_A : COLOR_B}
                readOnly={finalized || !canOperateActiveTeam}
                statsLocked={pendiente || timerEstado.etapa === "WARMUP"}
                canAddPlayers={canOperateActiveTeam}
                isAdmin={gestionaLiga}
                getStat={getStat}
                bump={bump}
                entrar={entrar}
                mandarABanca={mandarABanca}
                revertirExpulsion={revertirExpulsion}
                ajustarCambios={ajustarCambios}
                onEditDorsal={setDorsalTarget}
                setView={setView}
                setToast={setToast}
                rotarZonas={canOperateAny ? rotarZonas : undefined}
                moverZona={moverZona}
                setSexo={setSexo}
                fullscreen={fullscreen}
                ultimasIncidencias={eventosAgrupados.slice(0, 3)}
              />
            </>
          )}
        </>
      )}

      {!fullscreen && (
        <div style={{ marginTop: 16 }}>
          <button
            type="button"
            onClick={() => setIncidenciasBottomOpen((v) => !v)}
            aria-expanded={incidenciasBottomOpen}
            className="font-mono-tech transition-all"
            style={{
              width: "100%",
              minHeight: 46,
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              background: SURFACE,
              border: `1px solid ${incidenciasBottomOpen ? ACCENT_LINE : LINE}`,
              color: TEXT,
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
              <span
                className={eventosAgrupados.length > 0 ? "animate-pulse" : undefined}
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 9999,
                  background: eventosAgrupados.length > 0 ? ACCENT_TEXT : MUTED,
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: 11, fontWeight: 800, color: ACCENT_TEXT, flexShrink: 0 }}>
                ÚLTIMAS INCIDENCIAS ({eventosAgrupados.length})
              </span>
              {eventosAgrupados[0]?.detalle && (
                <span
                  style={{
                    fontSize: 11,
                    color: MUTED,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  · {eventosAgrupados[0].detalle}
                </span>
              )}
            </div>
            {incidenciasBottomOpen ? (
              <ChevronUp size={16} style={{ color: ACCENT_TEXT, flexShrink: 0 }} />
            ) : (
              <ChevronDown size={16} style={{ color: MUTED, flexShrink: 0 }} />
            )}
          </button>

          {incidenciasBottomOpen && (
            <div
              style={{
                border: `1px solid ${LINE}`,
                borderTop: "none",
                background: INK,
                padding: 12,
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              {eventosAgrupados.length === 0 ? (
                <p className="font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                  Todavía no hay incidencias registradas en vivo.
                </p>
              ) : (
                eventosAgrupados.slice(0, 6).map((ev) => {
                  const esA = ev.equipo_id === match.equipo_a_id;
                  const esB = ev.equipo_id === match.equipo_b_id;
                  const badgeCol = esA ? COLOR_A.text : esB ? COLOR_B.text : GOLD;
                  return (
                    <div
                      key={ev.id}
                      className="font-mono-tech"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        padding: "7px 10px",
                        background: SURFACE,
                        border: `1px solid ${LINE}`,
                        fontSize: 11,
                      }}
                    >
                      <span style={{ color: badgeCol, fontWeight: 700, minWidth: 0 }}>
                        {ev.detalle}
                      </span>
                      <span style={{ color: MUTED, flexShrink: 0 }}>
                        {ev.minuto || fmtRelojNeto(segundosDeEvento(ev))}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
          {(revisionCambios.length > 0 || enRevision) && (
            <div style={{ marginTop: 10 }}>
              <RevisionChangesDrawer
                cambios={revisionCambios}
                open={revisionChangesOpen}
                onToggle={() => setRevisionChangesOpen((v) => !v)}
                teamAId={match.equipo_a_id}
                teamAName={teamName(db, match.equipo_a_id)}
                teamBName={teamName(db, match.equipo_b_id)}
              />
            </div>
          )}
        </div>
      )}

      {!fullscreen && !perms.timerOnlyMode && mvpsPartido.length > 0 && (
        <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {mvpsPartido.map((item) => (
              <MvpCard
                key={item.sexo}
                titulo={finalized ? "MVP DEL PARTIDO" : "MVP EN VIVO"}
                mvp={item}
                enVivo={!finalized}
              />
            ))}
          </div>
          <ValoracionGlosario />
        </div>
      )}

      {!fullscreen && (
        <div
          style={{
            marginTop: 32,
            display: "flex",
            justifyContent: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          {!canEdit ? null : finalized ? (
            gestionaLiga ? (
              <button
                type="button"
                onClick={reabrir}
                style={{
                  ...btnGhost,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "12px 20px",
                }}
              >
                <Unlock size={16} /> Reabrir para corregir estadísticas
              </button>
            ) : null
          ) : enCurso ? (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              style={{
                ...btnDanger,
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "14px 24px",
                fontSize: 13,
              }}
            >
              <Trophy size={16} /> Finalizar partido
            </button>
          ) : null}

          {gestionaLiga && (
            <button
              type="button"
              onClick={() => setResetStatsOpen(true)}
              style={{
                ...btnGhost,
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "12px 20px",
                color: RED,
                borderColor: RED,
              }}
            >
              <RotateCcw size={16} /> Reestablecer partido
            </button>
          )}
        </div>
      )}

      {fullscreen && compactToolsOpen && (
        <Modal wide onClose={() => setCompactToolsOpen(false)}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 12,
            }}
          >
            <h3
              className="font-display"
              style={{ fontSize: 18, fontWeight: 900, textTransform: "uppercase" }}
            >
              Herramientas del partido
            </h3>
            <button
              type="button"
              onClick={() => setCompactToolsOpen(false)}
              style={{ ...btnGhost, minHeight: 36, padding: "4px 10px" }}
            >
              Cerrar
            </button>
          </div>

          {canEdit && !finalized && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <p
                  className="font-mono-tech"
                  style={{ fontSize: 10, fontWeight: 800, color: MUTED, marginBottom: 6 }}
                >
                  ETAPA DEL PARTIDO
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {TIMER_STAGES.map((st) => {
                    const active = timerEstado.etapa === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={timerBusy}
                        onClick={() => cambiarEtapaTimer(st.id, st.duracionSeg)}
                        className="font-mono-tech"
                        style={{
                          minHeight: 36,
                          padding: "4px 8px",
                          fontSize: 10,
                          fontWeight: 800,
                          cursor: timerBusy ? "wait" : "pointer",
                          background: active ? FLUOR : INK,
                          color: active ? ON_FLUOR : MUTED,
                          border: `1px solid ${active ? ACCENT_LINE : LINE}`,
                        }}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p
                  className="font-mono-tech"
                  style={{ fontSize: 10, fontWeight: 800, color: MUTED, marginBottom: 6 }}
                >
                  AJUSTAR RELOJ ({fmtRelojNeto(timerEstado.restanteSeg)})
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {[
                    { label: "+1m", seg: 60 },
                    { label: "+5m", seg: 300 },
                    { label: "+10m", seg: 600 },
                    { label: "+10s", seg: 10 },
                    { label: "-10s", seg: -10 },
                  ].map((adj) => (
                    <button
                      key={adj.label}
                      type="button"
                      disabled={timerBusy}
                      onClick={() => sumarTiempoReloj(adj.seg)}
                      className="font-mono-tech tabular-nums"
                      style={{
                        minHeight: 36,
                        padding: "4px 10px",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: timerBusy ? "wait" : "pointer",
                        background: INK,
                        color: TEXT,
                        border: `1px solid ${LINE}`,
                      }}
                    >
                      {adj.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p
                  className="font-mono-tech"
                  style={{ fontSize: 10, fontWeight: 800, color: MUTED, marginBottom: 6 }}
                >
                  TIMER TV
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}${window.location.pathname}?tv=${matchId}`;
                      window.open(
                        url,
                        "estadistik-tv",
                        "noopener,noreferrer,width=1280,height=720",
                      );
                    }}
                    className="font-mono-tech"
                    style={{
                      minHeight: 36,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "4px 10px",
                      fontSize: 10,
                      fontWeight: 800,
                      cursor: "pointer",
                      background: INK,
                      color: ACCENT_TEXT,
                      border: `1px solid ${ACCENT_LINE}`,
                    }}
                  >
                    <ExternalLink size={12} /> TIMER TV
                  </button>
                  <a
                    href={buildPlanillasAppUrl(matchId, import.meta.env.VITE_PLANILLAS_URL)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (isAdmin || isLigaOrganizer) {
                        e.preventDefault();
                        openPlanillasWithSso({
                          matchId,
                          supabase,
                          baseUrl: import.meta.env.VITE_PLANILLAS_URL,
                        });
                      }
                    }}
                    className="font-mono-tech"
                    style={{
                      minHeight: 44,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "4px 10px",
                      fontSize: 10,
                      fontWeight: 800,
                      textDecoration: "none",
                      background: INK,
                      color: ACCENT_TEXT,
                      border: `1px solid ${ACCENT_LINE}`,
                    }}
                  >
                    <PenTool size={12} /> FIRMAS DIGITALES
                  </a>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setCompactToolsOpen(false);
              if (vistaLog) {
                setVistaLog(false);
              } else {
                setVistaLog(true);
                cargarLogEventos();
              }
            }}
            style={{ ...btnGhost, width: "100%", marginTop: 14 }}
          >
            {vistaLog ? "VOLVER A LA PLANILLA" : `VER MINUTO A MINUTO (${eventos.length})`}
          </button>
        </Modal>
      )}

      {timeoutModalOpen && canOperateTimer && !finalized && (
        <Modal onClose={() => setTimeoutModalOpen(false)}>
          <h3
            className="font-display"
            style={{ marginBottom: 4, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
          >
            Tiempo muerto
          </h3>
          <p className="font-mono-tech" style={{ marginBottom: 14, fontSize: 12, color: MUTED }}>
            SELECCIONÁ EL EQUIPO QUE PIDE MINUTO · {periodoCorto(periodo)}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
            {[
              { key: "a", id: match.equipo_a_id, color: COLOR_A },
              { key: "b", id: match.equipo_b_id, color: COLOR_B },
            ].map(({ key, id, color }) => {
              const usados = minutosUsados(eventos, id, periodo);
              const agotado = usados >= MINUTOS_POR_EQUIPO;
              const bloqueado = agotado || !puedeNuevoMinuto;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={bloqueado}
                  onClick={() => {
                    pedirMinuto(id);
                    setTimeoutModalOpen(false);
                  }}
                  className="font-mono-tech"
                  style={{
                    minHeight: 52,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "0 14px",
                    fontSize: 13,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    cursor: bloqueado ? "default" : "pointer",
                    opacity: bloqueado ? 0.45 : 1,
                    border: `1px solid ${bloqueado ? LINE : color.ring}`,
                    background: bloqueado ? INK : color.bg,
                    color: bloqueado ? MUTED : color.text,
                  }}
                >
                  <span
                    style={{
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {teamName(db, id)}
                  </span>
                  <span style={{ flexShrink: 0, fontSize: 11 }}>
                    {agotado
                      ? "SIN MINUTOS"
                      : !puedeNuevoMinuto
                        ? "REANUDÁ EL JUEGO"
                        : `${usados}/${MINUTOS_POR_EQUIPO} USADOS`}
                  </span>
                </button>
              );
            })}
          </div>
          {timerEstado.timeoutActivo && (
            <button
              type="button"
              disabled={timerBusy}
              onClick={() => {
                cancelarTiempoMuerto();
                setTimeoutModalOpen(false);
              }}
              style={{
                ...btnGhost,
                width: "100%",
                marginBottom: 8,
                color: GOLD,
                borderColor: GOLD,
              }}
            >
              CANCELAR TIEMPO MUERTO EN CURSO
            </button>
          )}
          <button
            type="button"
            onClick={() => setTimeoutModalOpen(false)}
            style={{ ...btnGhost, width: "100%" }}
          >
            Cancelar
          </button>
        </Modal>
      )}

      {resetStatsOpen && gestionaLiga && (
        <Modal onClose={() => !resettingStats && setResetStatsOpen(false)}>
          <h3
            className="font-display"
            style={{ marginBottom: 8, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
          >
            ¿Reestablecer partido?
          </h3>
          <p style={{ marginBottom: 20, fontSize: 14, color: MUTED }}>
            Todo el partido volverá a cero: se borrarán las estadísticas de jugadores, el minuto a
            minuto, los cambios, el marcador (0 - 0) y el reloj, quedando nuevamente en estado
            pendiente. Esta acción no se puede deshacer.
          </p>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button
              type="button"
              disabled={resettingStats}
              onClick={() => setResetStatsOpen(false)}
              style={btnGhost}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={resettingStats}
              onClick={reestablecerEstadisticas}
              style={btnDanger}
            >
              {resettingStats ? "Reestableciendo..." : "Sí, reestablecer"}
            </button>
          </div>
        </Modal>
      )}

      {confirmOpen && (
        <Modal onClose={() => setConfirmOpen(false)}>
          <h3
            className="font-display"
            style={{ marginBottom: 8, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
          >
            ¿Finalizar el partido?
          </h3>
          <p style={{ marginBottom: 20, fontSize: 14, color: MUTED }}>
            {gestionaLiga
              ? "Las estadísticas quedarán guardadas en Supabase. Si necesitás corregir algo más adelante, vas a poder reabrirlo desde esta pantalla."
              : "Las estadísticas quedarán cerradas oficialmente. Una vez finalizado, solo el organizador o administrador podrá reabrirlo."}
          </p>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" onClick={() => setConfirmOpen(false)} style={btnGhost}>
              Cancelar
            </button>
            <button type="button" onClick={finalize} style={btnDanger}>
              Finalizar partido
            </button>
          </div>
        </Modal>
      )}
      {dorsalTarget && (
        <DorsalModal
          player={dorsalTarget}
          habitual={dorsalTarget.numero}
          actual={
            db.stats.find((st) => st.partido_id === matchId && st.jugador_id === dorsalTarget.id)
              ?.dorsal ?? null
          }
          otros={otrosDe(dorsalTarget)}
          onClose={() => setDorsalTarget(null)}
          onSave={(d) => {
            setDorsal(dorsalTarget.id, d);
            setDorsalTarget(null);
          }}
        />
      )}
      {editOpen && (
        <EditMatchModal
          db={db}
          match={match}
          commit={commit}
          onClose={() => setEditOpen(false)}
          onReopen={reabrir}
          isAdmin={gestionaLiga}
          setToast={setToast}
        />
      )}
      {deleteOpen && gestionaLiga && (
        <DeleteMatchModal
          db={db}
          match={match}
          commit={commit}
          onClose={() => setDeleteOpen(false)}
          afterDelete={() => setView({ name: "matches" })}
        />
      )}
      {preMatchOpen && perms.canEditPreMatch && !finalized && preMatchLoaded && (
        <PreMatchSetupModal
          match={match}
          teamAName={teamName(db, match.equipo_a_id)}
          teamBName={teamName(db, match.equipo_b_id)}
          playersA={db.players.filter((p) => p.equipo_id === match.equipo_a_id)}
          playersB={db.players.filter((p) => p.equipo_id === match.equipo_b_id)}
          initialOfficials={officialsMap}
          defaultDtA={db.teams.find((t) => t.id === match.equipo_a_id)?.entrenador_nombre || ""}
          defaultDtB={db.teams.find((t) => t.id === match.equipo_b_id)?.entrenador_nombre || ""}
          initialNoJuegaMap={noJuegaMap}
          initialRosterConfirmed={rosterConfirmed}
          canDeleteCatalog={gestionaLiga}
          mandatory={!preMatchCompleto}
          onExitMatch={() => {
            setPreMatchOpen(false);
            setOfficialSigsOpen(false);
            setView({ name: "matches" });
          }}
          onClose={() => setPreMatchOpen(false)}
          onSaved={({ planillero_nombre, officials, noJuegaMap: nextNoJuega }) => {
            syncMatchRow?.({ id: matchId, planillero_nombre });
            commit((prev) => ({
              ...prev,
              matches: prev.matches.map((m) =>
                m.id === matchId ? { ...m, planillero_nombre } : m,
              ),
            }));
            setOfficialsMap({
              arbitro_1: officials.arbitro_1 || "",
              arbitro_2: officials.arbitro_2 || "",
              entrenador_a: officials.entrenador_a || "",
              entrenador_b: officials.entrenador_b || "",
            });
            setNoJuegaMap(nextNoJuega || {});
            setRosterConfirmed(true);
            setPreMatchOpen(false);
            setOfficialSigsOpen(true);
            setToast("Datos de mesa y ausentes registrados. Tomá las firmas de autoridades.");
          }}
        />
      )}
      {officialSigsOpen && perms.canEditPreMatch && !finalized && (
        <OfficialSignaturesModal
          match={match}
          teamAName={teamName(db, match.equipo_a_id)}
          teamBName={teamName(db, match.equipo_b_id)}
          mandatory={!officialSignaturesComplete}
          onBackToSetup={() => {
            setOfficialSigsOpen(false);
            setPreMatchOpen(true);
          }}
          onExitMatch={() => {
            setPreMatchOpen(false);
            setOfficialSigsOpen(false);
            setView({ name: "matches" });
          }}
          onSignaturesChange={handleOfficialSignaturesChange}
          onClose={() => setOfficialSigsOpen(false)}
        />
      )}
      {qrModalOpen && canManageQr && (
        <MatchQrModal
          open={qrModalOpen}
          onClose={() => setQrModalOpen(false)}
          matchId={matchId}
          matchTitle={`${teamName(db, match.equipo_a_id)} vs ${teamName(db, match.equipo_b_id)}`}
          localName={teamName(db, match.equipo_a_id)}
          visitanteName={teamName(db, match.equipo_b_id)}
          userId={userId}
          setToast={setToast}
        />
      )}
    </div>
  );
}

function Tarjetas({ s }) {
  if (!s.amarillas && !s.rojas) return null;
  const carta = (bg, k) => (
    <span
      key={k}
      style={{
        display: "inline-block",
        width: 8,
        height: 12,
        background: bg,
        border: `1px solid ${CARD_BORDER_SUBTLE}`,
      }}
    />
  );
  return (
    <span
      style={{ display: "inline-flex", gap: 3, marginLeft: 6, verticalAlign: "middle" }}
      aria-label={`${s.amarillas} amarilla(s), ${s.rojas} roja(s)`}
    >
      {Array.from({ length: s.amarillas }, (_, i) => carta("#FACC15", `a${i}`))}
      {Array.from({ length: s.rojas }, (_, i) => carta("#EF4444", `r${i}`))}
    </span>
  );
}

function LiveTeamPanel({
  db,
  match,
  teamId,
  equipoKey,
  color,
  readOnly,
  statsLocked = false,
  canAddPlayers,
  isAdmin,
  getStat,
  bump,
  entrar,
  mandarABanca,
  revertirExpulsion,
  ajustarCambios,
  onEditDorsal,
  setView,
  setToast,
  rotarZonas,
  moverZona,
  setSexo,
  fullscreen = false,
  ultimasIncidencias = [],
}) {
  const [selId, setSelId] = useState(null);
  const [corregir, setCorregir] = useState(false);
  const [entraId, setEntraId] = useState(null);
  const [cambioPendiente, setCambioPendiente] = useState(null);
  const [verTodos, setVerTodos] = useState(false);
  const [showCotas, setShowCotas] = useState(false);
  const [mobileGenderTab, setMobileGenderTab] = useState("varon");
  const [rosterOpen, setRosterOpen] = useState(false);
  const [cambioSelectorOpen, setCambioSelectorOpen] = useState(false);
  const [asistenciaGol, setAsistenciaGol] = useState(null);

  const players = db.players.filter((p) => p.equipo_id === teamId).sort(porGenero);
  const info = players.map((p) => ({
    p,
    s: getStat(p.id),
    jugo: db.stats.some((st) => st.partido_id === match.id && st.jugador_id === p.id),
  }));
  const enCancha = info.filter((x) => x.s.en_cancha);
  const resto = info.filter((x) => !x.s.en_cancha);
  const cambios = match[`cambios_${equipoKey}`] || 0;
  const sel = enCancha.find((x) => x.p.id === selId) || null;
  const ataque = enCancha.filter((x) => x.s.zona === "ataque");
  const defensa = enCancha.filter((x) => x.s.zona === "defensa");
  const sinZona = enCancha.filter((x) => x.s.zona !== "ataque" && x.s.zona !== "defensa");
  const tot = info.reduce(
    (a, x) => ({
      fp: a.fp + x.s.free_pass,
      pen: a.pen + x.s.penales,
      am: a.am + x.s.amarillas,
      ro: a.ro + x.s.rojas,
    }),
    { fp: 0, pen: 0, am: 0, ro: 0 },
  );

  const teamPuntos = info.reduce((sum, x) => sum + x.s.puntos, 0);
  const teamAsistencias = info.reduce((sum, x) => sum + x.s.asistencias, 0);
  const sinCupoAsist = teamAsistencias >= teamPuntos;

  const dorsalDe = (x) => x.s.dorsal ?? x.p.numero ?? "–";

  const aplicar = (a) => {
    if (!sel) return;
    const delta = corregir ? -1 : 1;
    bump(sel.p.id, a.field, delta);
    if (corregir) setCorregir(false);
    if (delta > 0 && a.field === "puntos") {
      const companeros = enCancha.filter((x) => x.p.id !== sel.p.id);
      if (companeros.length > 0) {
        setAsistenciaGol({ goleador: sel.p });
      }
    }
    if (delta > 0 && a.field === "rojas") {
      setToast?.(`Roja directa para ${verNombre(sel.p.nombre)}: sale de la cancha.`);
      setSelId(null);
    }
    if (delta > 0 && a.field === "amarillas" && sel.s.amarillas + 1 >= 2) {
      setToast?.(`2ª amarilla para ${verNombre(sel.p.nombre)}: expulsado, sale de la cancha.`);
      setSelId(null);
    }
  };

  const iniciarCambio = (x) => {
    const zonaActual = x.s.zona || null;
    mandarABanca(x.p.id);
    if (selId === x.p.id) setSelId(null);
    setVerTodos(false);
    setCambioPendiente({ sale: x.p, zona: zonaActual });
  };

  const confirmarIngresoCambio = (jugadorEntraId) => {
    if (!cambioPendiente) return;
    entrar(jugadorEntraId, null, cambioPendiente.zona, true, cambioPendiente.sale?.id || null);
    setSelId(jugadorEntraId);
    setCambioPendiente(null);
  };

  const anularCambio = () => {
    if (!cambioPendiente) return;
    entrar(cambioPendiente.sale.id, null, cambioPendiente.zona, false);
    setCambioPendiente(null);
  };

  const pedirEntrada = (x) => {
    if (enCancha.length < EN_CANCHA) {
      entrar(x.p.id, null);
      setSelId(x.p.id);
    } else {
      setVerTodos(false);
      setEntraId(x.p.id);
    }
  };

  const entrarAZona = (x, zona) => {
    const listaZona = zona === "ataque" ? ataque : defensa;
    if (enCancha.length >= EN_CANCHA) {
      pedirEntrada(x);
      return;
    }
    if (listaZona.length >= POR_ZONA) {
      setToast?.(
        `Cupo completo en ${zona === "ataque" ? "Ataque" : "Defensa"} (${POR_ZONA}/${POR_ZONA}).`,
      );
      return;
    }
    if (x.p.sexo && listaZona.filter((item) => item.p.sexo === x.p.sexo).length >= POR_SEXO) {
      setToast?.(
        `Ya hay ${POR_SEXO} ${x.p.sexo === "varon" ? "varones" : "mujeres"} en ${zona === "ataque" ? "Ataque" : "Defensa"}.`,
      );
      return;
    }
    entrar(x.p.id, null, zona, false);
    setSelId(x.p.id);
  };

  const chico = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: 28,
    width: 28,
    border: `1px solid ${LINE}`,
    background: SURFACE,
    color: TEXT,
    cursor: "pointer",
  };

  const entraJugador = entraId ? players.find((p) => p.id === entraId) : null;
  const mismoSexoEntra = (x) => !entraJugador?.sexo || !x.p.sexo || x.p.sexo === entraJugador.sexo;
  const candidatosSalida = verTodos ? enCancha : enCancha.filter(mismoSexoEntra);

  const suplentesHabilitados = resto.filter(
    (x) => !estaExpulsado(x.s) && x.p.id !== cambioPendiente?.sale.id,
  );
  const mismoSexoCambio = (x) =>
    !cambioPendiente?.sale.sexo || !x.p.sexo || x.p.sexo === cambioPendiente.sale.sexo;
  const candidatosIngreso = verTodos
    ? suplentesHabilitados
    : suplentesHabilitados.filter(mismoSexoCambio);

  const atqV = ataque.filter((x) => x.p.sexo === "varon").length;
  const atqM = ataque.filter((x) => x.p.sexo === "mujer").length;
  const defV = defensa.filter((x) => x.p.sexo === "varon").length;
  const defM = defensa.filter((x) => x.p.sexo === "mujer").length;

  const renderRosterRow = (x) => {
    const inCourt = x.s.en_cancha;
    const isSel = sel?.p.id === x.p.id;
    const expulsado = !inCourt && estaExpulsado(x.s);
    const dorsal = dorsalDe(x);
    const zonaShort = x.s.zona === "ataque" ? "ATQ" : x.s.zona === "defensa" ? "DEF" : "CANC";
    const statsText = resumenStats(x.s);

    return (
      <div
        key={x.p.id}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          padding: "7px 8px",
          border: `1px solid ${isSel ? ACCENT_LINE : LINE_SOFT}`,
          background: isSel ? ACCENT_SOFT : INK,
          opacity: expulsado ? 0.65 : 1,
        }}
      >
        <div
          onClick={
            !readOnly && inCourt ? () => setSelId(sel?.p.id === x.p.id ? null : x.p.id) : undefined
          }
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            minWidth: 0,
            flex: 1,
            cursor: !readOnly && inCourt ? "pointer" : "default",
          }}
        >
          {!readOnly && onEditDorsal ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditDorsal(x.p);
              }}
              title="Cambiar dorsal solo para este partido"
              className="font-mono-tech"
              style={{
                minWidth: 28,
                height: 24,
                padding: "0 4px",
                border: `1px solid ${LINE_SOFT}`,
                background: SURFACE,
                color: SEXO[x.p.sexo]?.color || color.text,
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              {dorsal}
            </button>
          ) : (
            <span
              className="font-mono-tech"
              style={{
                minWidth: 24,
                fontSize: 11,
                fontWeight: 800,
                color: SEXO[x.p.sexo]?.color || color.text,
                flexShrink: 0,
              }}
            >
              {dorsal}
            </span>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                fontSize: 12,
                fontWeight: 700,
                color: TEXT,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {verNombre(x.p.nombre)}
              </span>
              <Tarjetas s={x.s} />
            </div>
            {statsText !== "Sin acciones" && (
              <p
                className="font-mono-tech tabular-nums"
                style={{ fontSize: 10, color: MUTED, lineHeight: 1.25 }}
              >
                {statsText}
              </p>
            )}
          </div>
        </div>

        {!readOnly && (
          <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
            {expulsado ? (
              <button
                type="button"
                onClick={() => revertirExpulsion(x.p.id)}
                title="Revertir expulsión y reincorporar"
                className="font-mono-tech"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 3,
                  padding: "4px 6px",
                  border: `1px solid ${GOLD}`,
                  background: GOLD_SOFT,
                  color: GOLD,
                  fontSize: 10,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                <RotateCcw size={11} /> REV
              </button>
            ) : inCourt ? (
              <>
                <button
                  type="button"
                  onClick={() => moverZona(x.p.id)}
                  title="Cambiar entre Ataque y Defensa"
                  className="font-mono-tech"
                  style={{
                    padding: "3px 6px",
                    background: FLUOR,
                    color: ON_FLUOR,
                    border: "none",
                    fontSize: 10,
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  {zonaShort}
                </button>
                <button
                  type="button"
                  onClick={() => iniciarCambio(x)}
                  title="Enviar a la banca y elegir reemplazo"
                  className="font-mono-tech"
                  style={{
                    padding: "3px 6px",
                    border: `1px solid ${LINE_SOFT}`,
                    background: ELEVATED,
                    color: ACCENT_TEXT,
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  CAMBIO
                </button>
                <button
                  type="button"
                  onClick={() => {
                    mandarABanca(x.p.id);
                    if (selId === x.p.id) setSelId(null);
                  }}
                  title="Sacar al banco"
                  className="font-mono-tech"
                  style={{
                    padding: "3px 6px",
                    border: `1px solid ${LINE_SOFT}`,
                    background: SURFACE,
                    color: MUTED,
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  SALIR
                </button>
              </>
            ) : (
              <>
                {isAdmin &&
                  !x.p.sexo &&
                  ["varon", "mujer"].map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSexo(x.p.id, k)}
                      title={`Marcar como ${SEXO[k].nombre.toLowerCase()}`}
                      style={{
                        ...chico,
                        height: 26,
                        width: 26,
                        color: SEXO[k].color,
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      {SEXO[k].sim}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => entrarAZona(x, "ataque")}
                  className="font-mono-tech"
                  style={{
                    padding: "4px 6px",
                    border: `1px solid ${COLOR_A.ring}`,
                    background: COLOR_A.bg,
                    color: COLOR_A.text,
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  ATQ
                </button>
                <button
                  type="button"
                  onClick={() => entrarAZona(x, "defensa")}
                  className="font-mono-tech"
                  style={{
                    padding: "4px 6px",
                    border: `1px solid ${COLOR_B.ring}`,
                    background: COLOR_B.bg,
                    color: COLOR_B.text,
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  DEF
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  const varones = info.filter((x) => x.p.sexo === "varon");
  const mujeres = info.filter((x) => x.p.sexo === "mujer");
  const sinGenero = info.filter((x) => x.p.sexo !== "varon" && x.p.sexo !== "mujer");

  return (
    <div
      className="live-panel-shell"
      style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}
    >
      {players.length === 0 ? (
        <div style={{ border: `1px solid ${LINE}`, background: SURFACE, padding: 16 }}>
          <EmptyState
            text="Este equipo todavía no tiene jugadores cargados."
            action={
              canAddPlayers ? (
                <button
                  type="button"
                  onClick={() => setView({ name: "teams", teamId })}
                  style={{ ...btnPrimary, marginTop: 12 }}
                >
                  Agregar jugadores
                </button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="court-workspace-grid">
          {/* PANEL PLANTEL (Desktop izquierda / Mobile debajo de cancha) */}
          <aside
            className={fullscreen ? "order-2" : "order-2 min-[960px]:order-1"}
            style={{
              border: `1px solid ${LINE}`,
              background: SURFACE,
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "9px 12px",
                borderBottom: !fullscreen ? `1px solid ${LINE_SOFT}` : "none",
                background: color.bg,
              }}
            >
              {fullscreen ? (
                <button
                  type="button"
                  onClick={() => setRosterOpen((v) => !v)}
                  aria-expanded={rosterOpen}
                  className="font-mono-tech tabular-nums"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    fontSize: 11,
                    fontWeight: 800,
                    color: color.text,
                    cursor: "pointer",
                  }}
                >
                  <span>
                    PLANTEL ({enCancha.length}/{EN_CANCHA})
                  </span>
                  <span className="live-roster-chevron inline-flex">
                    {rosterOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </span>
                </button>
              ) : (
                <span
                  className="font-mono-tech tabular-nums"
                  style={{ fontSize: 11, fontWeight: 800, color: color.text }}
                >
                  PLANTEL ({enCancha.length}/{EN_CANCHA})
                </span>
              )}
              {!readOnly && canAddPlayers && (
                <button
                  type="button"
                  onClick={() => setView({ name: "teams", teamId })}
                  className="font-mono-tech"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "4px 8px",
                    border: `1px solid ${LINE}`,
                    background: SURFACE,
                    color: TEXT,
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  <UserPlus size={12} /> + JUGADOR
                </button>
              )}
            </div>

            {!fullscreen && !readOnly && (
              <div
                className="grid grid-cols-2 border-b min-[960px]:hidden"
                style={{ borderColor: LINE_SOFT }}
              >
                {[
                  ["varon", "VARONES ♂"],
                  ["mujer", "MUJERES ♀"],
                ].map(([k, lbl]) => {
                  const active = mobileGenderTab === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setMobileGenderTab(k)}
                      className="font-mono-tech"
                      style={{
                        padding: "9px 6px",
                        fontSize: 11,
                        fontWeight: 800,
                        border: "none",
                        borderBottom: `2px solid ${active ? SEXO[k].color : "transparent"}`,
                        background: active ? ELEVATED : "transparent",
                        color: active ? SEXO[k].color : MUTED,
                        cursor: "pointer",
                      }}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            )}

            <div
              className="live-roster-inline"
              style={{
                padding: 10,
                display: "flex",
                flexDirection: "column",
                gap: 12,
                maxHeight: 460,
                overflowY: "auto",
                flex: 1,
              }}
            >
              {readOnly ? (
                <>
                  {info.filter((x) => x.s.en_cancha || x.jugo).length === 0 ? (
                    <p className="font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                      Sin participación registrada.
                    </p>
                  ) : (
                    info.filter((x) => x.s.en_cancha || x.jugo).map((x) => renderRosterRow(x))
                  )}
                </>
              ) : (
                <>
                  <div
                    className={mobileGenderTab === "varon" ? "block" : "hidden min-[960px]:block"}
                  >
                    <div
                      className="font-mono-tech"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 11,
                        fontWeight: 800,
                        color: SEXO.varon.color,
                        marginBottom: 6,
                      }}
                    >
                      <span>VARONES ♂</span>
                      <span style={{ color: MUTED }}>{varones.length}</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {varones.map(renderRosterRow)}
                    </div>
                  </div>

                  <div
                    className={mobileGenderTab === "mujer" ? "block" : "hidden min-[960px]:block"}
                  >
                    <div
                      className="font-mono-tech"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 11,
                        fontWeight: 800,
                        color: SEXO.mujer.color,
                        marginBottom: 6,
                      }}
                    >
                      <span>MUJERES ♀</span>
                      <span style={{ color: MUTED }}>{mujeres.length}</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {mujeres.map(renderRosterRow)}
                    </div>
                  </div>

                  {sinGenero.length > 0 && (
                    <div>
                      <div
                        className="font-mono-tech"
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 11,
                          fontWeight: 800,
                          color: GOLD,
                          marginBottom: 6,
                        }}
                      >
                        <span>SIN GÉNERO ASIGNADO</span>
                        <span style={{ color: MUTED }}>{sinGenero.length}</span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {sinGenero.map(renderRosterRow)}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>

          {/* PANEL CANCHA ISOMÉTRICA 40x20m */}
          <div
            className={fullscreen ? "order-1" : "order-1 min-[960px]:order-2"}
            style={{
              border: `1px solid ${LINE}`,
              background: SURFACE,
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
            }}
          >
            {/* Contadores Ataque / Cambios / Defensa */}
            <div
              className="court-header-bar font-mono-tech tabular-nums"
              style={{
                padding: "8px 12px",
                borderBottom: `1px solid ${LINE_SOFT}`,
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                fontSize: 11,
              }}
            >
              <div
                className="court-header-ataque"
                style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
              >
                <span style={{ fontWeight: 800, color: TEXT }}>
                  ATAQUE{" "}
                  <span style={{ color: MUTED }}>
                    ({ataque.length}/{POR_ZONA})
                  </span>
                </span>
                <span style={{ color: SEXO.varon.color, fontWeight: 700 }}>
                  ♂ {atqV}/{POR_SEXO}
                </span>
                <span style={{ color: FAINT }}>·</span>
                <span style={{ color: SEXO.mujer.color, fontWeight: 700 }}>
                  ♀ {atqM}/{POR_SEXO}
                </span>
              </div>

              <div
                className="court-header-actions"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                {!readOnly && db.stats.some((st) => st.partido_id === match.id && st.en_cancha) && (
                  <button
                    type="button"
                    onClick={() => rotarZonas()}
                    title="Rotar ambos equipos (Ataque ⇄ Defensa)"
                    className="court-header-rotar font-mono-tech"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "3px 8px",
                      border: `1px solid ${color.ring}`,
                      background: color.bg,
                      color: color.text,
                      fontSize: 10,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    <Repeat size={11} /> ROTAR AMBOS
                  </button>
                )}

                <div
                  className="court-header-cambios"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    border: `1px solid ${LINE}`,
                    background: INK,
                    padding: "2px 8px",
                  }}
                >
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={() => setCambioSelectorOpen(true)}
                      title="Hacer sustitución (elegir quién sale y quién entra, o jugar con uno menos)"
                      className="font-mono-tech"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        background: "transparent",
                        border: "none",
                        padding: "2px 4px",
                        cursor: "pointer",
                        fontSize: "inherit",
                        fontWeight: "inherit",
                      }}
                    >
                      <span style={{ color: MUTED }}>CAMBIOS</span>
                      <strong style={{ color: cambios > MAX_CAMBIOS ? RED : ACCENT_TEXT }}>
                        {cambios}/{MAX_CAMBIOS}
                      </strong>
                    </button>
                  ) : (
                    <>
                      <span style={{ color: MUTED }}>CAMBIOS</span>
                      <strong style={{ color: cambios > MAX_CAMBIOS ? RED : ACCENT_TEXT }}>
                        {cambios}/{MAX_CAMBIOS}
                      </strong>
                    </>
                  )}
                  {!readOnly && (
                    <>
                      <button
                        type="button"
                        aria-label="Restar un cambio"
                        disabled={cambios === 0}
                        onClick={() => ajustarCambios(equipoKey, -1)}
                        style={{
                          ...chico,
                          height: 22,
                          width: 22,
                          opacity: cambios === 0 ? 0.35 : 1,
                        }}
                      >
                        <Minus size={11} />
                      </button>
                      <button
                        type="button"
                        aria-label="Hacer sustitución"
                        title="Hacer sustitución (elegir quién sale y quién entra)"
                        onClick={() => setCambioSelectorOpen(true)}
                        style={{ ...chico, height: 22, width: 22 }}
                      >
                        <Plus size={11} />
                      </button>
                    </>
                  )}
                </div>

                {!canAddPlayers && (
                  <button
                    type="button"
                    onClick={() => setShowCotas((v) => !v)}
                    className="font-mono-tech"
                    style={{
                      padding: "3px 8px",
                      border: `1px solid ${showCotas ? ACCENT_LINE : LINE}`,
                      background: showCotas ? ACCENT_SOFT : ELEVATED,
                      color: showCotas ? ACCENT_TEXT : MUTED,
                      fontSize: 10,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    COTAS (40×20m)
                  </button>
                )}
              </div>

              <div
                className="court-header-right"
                style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
              >
                <div
                  className="court-header-defensa"
                  style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
                >
                  <span style={{ fontWeight: 800, color: TEXT }}>
                    DEFENSA{" "}
                    <span style={{ color: MUTED }}>
                      ({defensa.length}/{POR_ZONA})
                    </span>
                  </span>
                  <span style={{ color: SEXO.varon.color, fontWeight: 700 }}>
                    ♂ {defV}/{POR_SEXO}
                  </span>
                  <span style={{ color: FAINT }}>·</span>
                  <span style={{ color: SEXO.mujer.color, fontWeight: 700 }}>
                    ♀ {defM}/{POR_SEXO}
                  </span>
                </div>
                <span
                  className="court-header-cancha"
                  style={{ color: color.text, fontWeight: 800, whiteSpace: "nowrap" }}
                >
                  CANCHA {enCancha.length}/{EN_CANCHA}
                </span>
              </div>
            </div>

            {/* Sub-barra de faltas y tarjetas */}
            <div
              className="font-mono-tech tabular-nums"
              style={{
                padding: "5px 12px",
                background: ELEVATED,
                borderBottom: `1px solid ${LINE_SOFT}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                fontSize: 11,
                color: MUTED,
              }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {readOnly
                  ? "Vista de formación en cancha."
                  : "Tocá un slot (+ ♂ / + ♀) o usá ATQ / DEF en el plantel."}
              </span>
              <span style={{ whiteSpace: "nowrap", flexShrink: 0, color: TEXT }}>
                FP <strong>{tot.fp}</strong> · PEN <strong>{tot.pen}</strong> · 🟨{" "}
                <strong>{tot.am}</strong> · 🟥 <strong>{tot.ro}</strong>
              </span>
            </div>

            <CourtBoard
              ataque={ataque}
              defensa={defensa}
              sinZona={sinZona}
              resto={resto.filter((x) => !estaExpulsado(x.s))}
              color={color}
              selectedId={selId}
              onSelect={(pid) => setSelId(selId === pid ? null : pid)}
              onEnterZone={(x, zona) => entrarAZona(x, zona)}
              readOnly={readOnly}
              showCotas={showCotas}
            />
          </div>
        </div>
      )}

      {!readOnly && players.length > 0 && (
        <div
          className="court-right-col"
          style={{ display: "flex", flexDirection: "column", gap: 8 }}
        >
          {statsLocked ? (
            <div
              className="court-actions-dock font-mono-tech"
              style={{
                border: `1px solid ${LINE}`,
                background: SURFACE,
                padding: "12px 14px",
                fontSize: 11,
                color: MUTED,
              }}
            >
              <strong style={{ color: ACCENT_TEXT }}>[ENTRADA EN CALOR]</strong> LAS ESTADÍSTICAS SE
              HABILITAN AL INICIAR EL 1ER TIEMPO.
            </div>
          ) : (
            <div
              className="court-actions-dock"
              style={{
                position: "sticky",
                bottom: 0,
                zIndex: 20,
                border: `1px solid ${LINE}`,
                background: SURFACE,
                padding: "10px 12px calc(10px + env(safe-area-inset-bottom, 0px))",
              }}
            >
              <div className="court-actions-player" style={{ marginBottom: 6 }}>
                <p
                  className="font-mono-tech"
                  style={{
                    minWidth: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    fontSize: 12,
                    color: sel ? TEXT : MUTED,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {sel ? (
                    <>
                      <strong style={{ color: SEXO[sel.p.sexo]?.color || ACCENT_TEXT }}>
                        #{dorsalDe(sel)}
                      </strong>
                      <span
                        style={{
                          minWidth: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {verNombre(sel.p.nombre)}
                      </span>
                      <span
                        style={{
                          flexShrink: 0,
                          padding: "1px 6px",
                          fontSize: 10,
                          fontWeight: 800,
                          textTransform: "uppercase",
                          color: color.text,
                          background: color.bg,
                          border: `1px solid ${color.ring}`,
                        }}
                      >
                        {
                          String(teamName(db, teamId) || "")
                            .trim()
                            .split(/\s+/)[0]
                        }
                      </span>
                    </>
                  ) : (
                    "[SELECCIONÁ JUGADOR]"
                  )}
                </p>
              </div>
              <div className="court-stats-grid">
                {ACCIONES.map((a) => {
                  const bloqueadoAsist = !corregir && a.id === "asist" && sinCupoAsist;
                  const disabledBtn = !sel || bloqueadoAsist;
                  const isGol = !corregir && a.tono === "gol";
                  const bg = corregir
                    ? DANGER_BG
                    : isGol
                      ? FLUOR
                      : a.tono === "amarilla"
                        ? AMBER_BG
                        : a.tono === "roja"
                          ? DANGER_BG
                          : a.tono === "falta"
                            ? WARNING_BG
                            : INK;
                  const borde = corregir
                    ? RED
                    : isGol
                      ? LINE
                      : a.tono === "amarilla"
                        ? YELLOW_BORDER
                        : a.tono === "roja"
                          ? RED
                          : LINE;
                  const fg = isGol
                    ? ON_FLUOR
                    : a.tono === "amarilla"
                      ? YELLOW_TEXT
                      : a.tono === "roja"
                        ? RED
                        : TEXT;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      disabled={disabledBtn}
                      onClick={() => aplicar(a)}
                      title={
                        bloqueadoAsist
                          ? "No puede haber más asistencias que puntos del equipo"
                          : undefined
                      }
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 2,
                        minHeight: 52,
                        minWidth: 0,
                        padding: "4px 2px",
                        border: `1px solid ${borde}`,
                        background: bg,
                        color: fg,
                        cursor: disabledBtn ? "default" : "pointer",
                        opacity: disabledBtn ? 0.35 : 1,
                        touchAction: "manipulation",
                      }}
                    >
                      <span
                        className="font-mono-tech"
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: "uppercase",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {corregir ? "− " : ""}
                        {a.label}
                      </span>
                      <span
                        className="font-mono-tech tabular-nums"
                        style={{ fontSize: 16, fontWeight: 800 }}
                      >
                        {sel ? a.val(sel.s) : "–"}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div
                className="court-actions-meta"
                style={{
                  marginTop: 6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span
                  className="font-mono-tech tabular-nums"
                  title="Asistencias registradas / Goles del equipo"
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: sinCupoAsist ? MUTED : ACCENT_TEXT,
                  }}
                >
                  ASIST {teamAsistencias}/{teamPuntos}
                </span>
                <button
                  type="button"
                  disabled={!sel}
                  aria-pressed={corregir}
                  onClick={() => setCorregir(!corregir)}
                  className="font-mono-tech"
                  style={{
                    minHeight: 32,
                    padding: "0 10px",
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    cursor: sel ? "pointer" : "default",
                    opacity: sel ? 1 : 0.35,
                    border: corregir ? `1px solid ${RED}` : `1px solid ${LINE}`,
                    background: corregir ? DANGER_STRONG_BG : INK,
                    color: corregir ? RED : TEXT,
                  }}
                >
                  − CORREGIR
                </button>
              </div>
            </div>
          )}

          {ultimasIncidencias.length > 0 && (
            <div
              className="live-recent-events"
              style={{
                border: `1px solid ${LINE}`,
                background: SURFACE,
                padding: "8px 10px",
              }}
            >
              <p
                className="font-mono-tech"
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  color: MUTED,
                  textAlign: "center",
                  letterSpacing: "0.08em",
                  marginBottom: 6,
                }}
              >
                ÚLTIMAS INCIDENCIAS
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {ultimasIncidencias.map((ev) => {
                  const esA = ev.equipo_id === match.equipo_a_id;
                  const esB = ev.equipo_id === match.equipo_b_id;
                  const esNeutral = !esA && !esB;
                  const esMinuto = ev.tipo === "MINUTO";
                  const esGol = ev.tipo === "PUNTOS";
                  const segPeriodo = segundosDeEvento(ev);
                  const evPeriodo = Number(ev.periodo) || 1;
                  const minutoCol = esA ? COLOR_A.text : esB ? COLOR_B.text : GOLD;
                  return (
                    <div
                      key={ev.id}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 11,
                      }}
                    >
                      <span
                        style={{
                          textAlign: "right",
                          color: esGol ? ACCENT_TEXT : COLOR_A.text,
                          fontWeight: esGol || esMinuto ? 800 : 600,
                          background: esMinuto && esA ? COLOR_A.bg : "transparent",
                          padding: esMinuto && esA ? "1px 4px" : 0,
                          minWidth: 0,
                        }}
                        title={esA ? ev.detalle : undefined}
                      >
                        {esA ? (
                          <>
                            <span
                              style={{
                                display: "block",
                                whiteSpace: "normal",
                                lineHeight: 1.25,
                                fontSize: 10,
                                wordBreak: "break-word",
                              }}
                            >
                              {ev.detalle}
                            </span>
                            {esGol && ev.asistenciaDetalle && (
                              <span
                                className="font-mono-tech"
                                style={{
                                  display: "block",
                                  fontSize: 9,
                                  fontWeight: 600,
                                  color: MUTED,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                ↳ {ev.asistenciaDetalle}
                              </span>
                            )}
                          </>
                        ) : (
                          ""
                        )}
                      </span>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 2,
                        }}
                      >
                        <span
                          className="font-mono-tech tabular-nums"
                          style={{
                            padding: "1px 6px",
                            fontSize: 10,
                            fontWeight: 800,
                            border: `1px solid ${esMinuto ? minutoCol : esGol ? ACCENT_LINE : LINE}`,
                            background: INK,
                            color: esMinuto ? minutoCol : esGol ? ACCENT_TEXT : MUTED,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {periodoCorto(evPeriodo)} {fmtRelojNeto(segPeriodo)}
                        </span>
                        {esNeutral && (
                          <span
                            className="font-mono-tech"
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: "#FFFFFF",
                              background: "#181C24",
                              border: `1px solid ${LINE}`,
                              padding: "1px 6px",
                              textAlign: "center",
                            }}
                          >
                            {ev.detalle}
                          </span>
                        )}
                      </div>
                      <span
                        style={{
                          textAlign: "left",
                          color: esGol ? ACCENT_TEXT : COLOR_B.text,
                          fontWeight: esGol || esMinuto ? 800 : 600,
                          background: esMinuto && esB ? COLOR_B.bg : "transparent",
                          padding: esMinuto && esB ? "1px 4px" : 0,
                          minWidth: 0,
                        }}
                        title={esB ? ev.detalle : undefined}
                      >
                        {esB ? (
                          <>
                            <span
                              style={{
                                display: "block",
                                whiteSpace: "normal",
                                lineHeight: 1.25,
                                fontSize: 10,
                                wordBreak: "break-word",
                              }}
                            >
                              {ev.detalle}
                            </span>
                            {esGol && ev.asistenciaDetalle && (
                              <span
                                className="font-mono-tech"
                                style={{
                                  display: "block",
                                  fontSize: 9,
                                  fontWeight: 600,
                                  color: MUTED,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                ↳ {ev.asistenciaDetalle}
                              </span>
                            )}
                          </>
                        ) : (
                          ""
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {fullscreen && rosterOpen && (
        <Modal wide onClose={() => setRosterOpen(false)}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 10,
            }}
          >
            <h3
              className="font-display"
              style={{
                fontSize: 18,
                fontWeight: 900,
                textTransform: "uppercase",
                color: color.text,
              }}
            >
              Plantel ({enCancha.length}/{EN_CANCHA})
            </h3>
            <button
              type="button"
              onClick={() => setRosterOpen(false)}
              style={{ ...btnGhost, minHeight: 36, padding: "4px 10px" }}
            >
              Cerrar
            </button>
          </div>
          {!readOnly && (
            <div className="mb-3 grid grid-cols-2 border-b" style={{ borderColor: LINE_SOFT }}>
              {[
                ["varon", "VARONES ♂"],
                ["mujer", "MUJERES ♀"],
              ].map(([k, lbl]) => {
                const active = mobileGenderTab === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMobileGenderTab(k)}
                    className="font-mono-tech"
                    style={{
                      padding: "9px 6px",
                      fontSize: 11,
                      fontWeight: 800,
                      border: "none",
                      borderBottom: `2px solid ${active ? SEXO[k].color : "transparent"}`,
                      background: active ? ELEVATED : "transparent",
                      color: active ? SEXO[k].color : MUTED,
                      cursor: "pointer",
                    }}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {readOnly ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {info.map(renderRosterRow)}
              </div>
            ) : (
              <>
                {mobileGenderTab === "varon" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {varones.map(renderRosterRow)}
                  </div>
                )}
                {mobileGenderTab === "mujer" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {mujeres.map(renderRosterRow)}
                  </div>
                )}
                {sinGenero.length > 0 && (
                  <div>
                    <div
                      className="font-mono-tech"
                      style={{ fontSize: 11, fontWeight: 800, color: GOLD, marginBottom: 4 }}
                    >
                      SIN GÉNERO ({sinGenero.length})
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {sinGenero.map(renderRosterRow)}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </Modal>
      )}

      {asistenciaGol && !readOnly && (
        <Modal onClose={() => setAsistenciaGol(null)}>
          <h3
            className="font-display"
            style={{
              marginBottom: 4,
              fontSize: 20,
              fontWeight: 900,
              textTransform: "uppercase",
              color: ACCENT_TEXT,
            }}
          >
            Gol · ¿Hubo asistencia?
          </h3>
          <p className="font-mono-tech" style={{ marginBottom: 12, fontSize: 12, color: MUTED }}>
            ANOTÓ #{asistenciaGol.goleador.numero ?? "–"} {verNombre(asistenciaGol.goleador.nombre)}
          </p>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              maxHeight: 260,
              overflowY: "auto",
              marginBottom: 12,
            }}
          >
            {enCancha
              .filter((x) => x.p.id !== asistenciaGol.goleador.id)
              .map((x) => (
                <button
                  key={x.p.id}
                  type="button"
                  onClick={() => {
                    bump(x.p.id, "asistencias", 1);
                    setAsistenciaGol(null);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    minHeight: 46,
                    border: `1px solid ${LINE}`,
                    background: INK,
                    color: TEXT,
                    padding: "0 12px",
                    textAlign: "left",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <span
                    className="font-mono-tech"
                    style={{ fontWeight: 800, color: SEXO[x.p.sexo]?.color || ACCENT_TEXT }}
                  >
                    #{dorsalDe(x)}
                  </span>
                  <span
                    style={{
                      minWidth: 0,
                      flex: 1,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {SEXO[x.p.sexo] && (
                      <span style={{ marginRight: 4, color: SEXO[x.p.sexo].color }}>
                        {SEXO[x.p.sexo].sim}
                      </span>
                    )}
                    {verNombre(x.p.nombre)}
                  </span>
                  <span className="font-mono-tech" style={{ fontSize: 10, color: ACCENT_TEXT }}>
                    ASIST →
                  </span>
                </button>
              ))}
          </div>
          <button
            type="button"
            onClick={() => setAsistenciaGol(null)}
            style={{ ...btnGhost, width: "100%" }}
          >
            SIN ASISTENCIA
          </button>
        </Modal>
      )}

      {cambioSelectorOpen && !readOnly && (
        <Modal onClose={() => setCambioSelectorOpen(false)}>
          <h3
            className="font-display"
            style={{ marginBottom: 4, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
          >
            Sustitución
          </h3>
          <p
            className="font-mono-tech"
            style={{ marginBottom: 12, fontSize: 12, color: cambios >= MAX_CAMBIOS ? RED : MUTED }}
          >
            CAMBIOS: {cambios}/{MAX_CAMBIOS}
            {cambios >= MAX_CAMBIOS ? " (LÍMITE ALCANZADO)" : ""}
          </p>

          {enCancha.length === 0 ? (
            <>
              <p style={{ marginBottom: 12, fontSize: 14, color: MUTED }}>
                No hay jugadores en cancha todavía. Elegí a quién ingresar:
              </p>
              {suplentesHabilitados.length === 0 ? (
                <p style={{ fontSize: 13, color: GOLD, marginBottom: 12 }}>
                  No hay jugadores disponibles en el plantel.
                </p>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    maxHeight: 260,
                    overflowY: "auto",
                    marginBottom: 14,
                  }}
                >
                  {suplentesHabilitados.map((x) => (
                    <div
                      key={x.p.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        minHeight: 46,
                        border: `1px solid ${LINE}`,
                        background: INK,
                        padding: "4px 10px",
                      }}
                    >
                      <span
                        className="font-mono-tech"
                        style={{ fontWeight: 800, color: ACCENT_TEXT }}
                      >
                        #{dorsalDe(x)}
                      </span>
                      <span
                        style={{
                          minWidth: 0,
                          flex: 1,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          fontSize: 14,
                          fontWeight: 600,
                          color: TEXT,
                        }}
                      >
                        {SEXO[x.p.sexo] && (
                          <span style={{ marginRight: 4, color: SEXO[x.p.sexo].color }}>
                            {SEXO[x.p.sexo].sim}
                          </span>
                        )}
                        {verNombre(x.p.nombre)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          entrarAZona(x, "ataque");
                          setCambioSelectorOpen(false);
                        }}
                        className="font-mono-tech"
                        style={{ ...chico, padding: "6px 10px", fontSize: 11, fontWeight: 800 }}
                      >
                        ATQ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          entrarAZona(x, "defensa");
                          setCambioSelectorOpen(false);
                        }}
                        className="font-mono-tech"
                        style={{ ...chico, padding: "6px 10px", fontSize: 11, fontWeight: 800 }}
                      >
                        DEF
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <p style={{ marginBottom: 10, fontSize: 14 }}>
                ¿Quién <strong>SALE</strong> de la cancha? (Luego elegís quién entra o jugar con uno
                menos)
              </p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  maxHeight: 280,
                  overflowY: "auto",
                  marginBottom: 14,
                }}
              >
                {enCancha.map((x) => (
                  <button
                    key={x.p.id}
                    type="button"
                    onClick={() => {
                      setCambioSelectorOpen(false);
                      iniciarCambio(x);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      minHeight: 46,
                      border: `1px solid ${LINE}`,
                      background: INK,
                      color: TEXT,
                      padding: "0 12px",
                      textAlign: "left",
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <span
                      className="font-mono-tech"
                      style={{ fontWeight: 800, color: ACCENT_TEXT }}
                    >
                      #{dorsalDe(x)}
                    </span>
                    <span
                      style={{
                        minWidth: 0,
                        flex: 1,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {SEXO[x.p.sexo] && (
                        <span style={{ marginRight: 4, color: SEXO[x.p.sexo].color }}>
                          {SEXO[x.p.sexo].sim}
                        </span>
                      )}
                      {verNombre(x.p.nombre)}
                    </span>
                    <span className="font-mono-tech" style={{ fontSize: 10, color: MUTED }}>
                      {x.s.zona === "ataque" ? "ATQ" : x.s.zona === "defensa" ? "DEF" : "CANCHA"}
                    </span>
                    <span className="font-mono-tech" style={{ fontSize: 10, color: RED }}>
                      SALE →
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setCambioSelectorOpen(false)}
            style={{ ...btnGhost, width: "100%" }}
          >
            Cancelar
          </button>
        </Modal>
      )}

      {cambioPendiente && (
        <Modal onClose={() => {}} disableBackdropClose>
          <div
            className="font-mono-tech"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: 11,
              fontWeight: 800,
              color: ACCENT_TEXT,
              marginBottom: 4,
            }}
          >
            <AlertTriangle size={14} />
            <span>SUSTITUCIÓN EN CURSO</span>
          </div>
          <h3
            className="font-display"
            style={{ marginBottom: 4, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
          >
            Salió {verNombre(cambioPendiente.sale.nombre)}
          </h3>
          <p style={{ marginBottom: 10, fontSize: 13, color: MUTED }}>
            Pasó a la banca
            {cambioPendiente.zona ? (
              <>
                {" "}
                desde{" "}
                <strong style={{ color: TEXT, textTransform: "uppercase" }}>
                  {cambioPendiente.zona}
                </strong>
              </>
            ) : (
              ""
            )}
            . Elegí qué jugador ingresa en su lugar:
          </p>

          {suplentesHabilitados.length === 0 ? (
            <div
              style={{
                border: `1px solid ${GOLD}`,
                background: GOLD_SOFT,
                padding: 12,
                marginBottom: 14,
              }}
            >
              <p className="font-mono-tech" style={{ fontSize: 11, fontWeight: 800, color: GOLD }}>
                SIN SUPLENTES DISPONIBLES
              </p>
              <p style={{ fontSize: 13, color: TEXT, marginTop: 4 }}>
                No quedan jugadores habilitados en la banca. El equipo continuará jugando con uno
                menos ({enCancha.length}/{EN_CANCHA}).
              </p>
            </div>
          ) : (
            <>
              {candidatosIngreso.length < suplentesHabilitados.length && (
                <p style={{ marginBottom: 10, fontSize: 12, color: MUTED }}>
                  Filtrado por mismo sexo ({SEXO[cambioPendiente.sale.sexo]?.sim}).{" "}
                  <button
                    type="button"
                    onClick={() => setVerTodos(true)}
                    className="font-mono-tech"
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      fontWeight: 700,
                      color: ACCENT_TEXT,
                      textDecoration: "underline",
                      cursor: "pointer",
                    }}
                  >
                    VER TODOS ({suplentesHabilitados.length})
                  </button>
                </p>
              )}

              {candidatosIngreso.length === 0 ? (
                <p style={{ fontSize: 13, color: GOLD, marginBottom: 12 }}>
                  No hay suplentes del mismo sexo disponibles. Tocá &quot;VER TODOS&quot; o confirmá
                  jugar con uno menos.
                </p>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    maxHeight: 260,
                    overflowY: "auto",
                    marginBottom: 14,
                  }}
                >
                  {candidatosIngreso.map((x) => (
                    <button
                      key={x.p.id}
                      type="button"
                      onClick={() => confirmarIngresoCambio(x.p.id)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        minHeight: 46,
                        border: `1px solid ${LINE}`,
                        background: INK,
                        color: TEXT,
                        padding: "0 12px",
                        textAlign: "left",
                        fontSize: 14,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <span
                        className="font-mono-tech"
                        style={{ fontWeight: 800, color: ACCENT_TEXT }}
                      >
                        #{dorsalDe(x)}
                      </span>
                      <span
                        style={{
                          minWidth: 0,
                          flex: 1,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {SEXO[x.p.sexo] && (
                          <span style={{ marginRight: 4, color: SEXO[x.p.sexo].color }}>
                            {SEXO[x.p.sexo].sim}
                          </span>
                        )}
                        Entra {verNombre(x.p.nombre)}
                      </span>
                      <span className="font-mono-tech" style={{ fontSize: 10, color: ACCENT_TEXT }}>
                        INGRESAR →
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              borderTop: `1px solid ${LINE}`,
              paddingTop: 12,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setToast?.(
                  `${teamName(db, teamId)} continúa con ${enCancha.length} jugadores en cancha.`,
                );
                setCambioPendiente(null);
              }}
              style={
                suplentesHabilitados.length === 0
                  ? { ...btnPrimary, width: "100%" }
                  : { ...btnGhost, width: "100%", color: GOLD, borderColor: GOLD }
              }
            >
              {suplentesHabilitados.length === 0
                ? "CONFIRMAR JUGAR CON UNO MENOS"
                : `JUGAR CON UNO MENOS (${enCancha.length}/${EN_CANCHA})`}
            </button>
            <button type="button" onClick={anularCambio} style={{ ...btnGhost, width: "100%" }}>
              ANULAR CAMBIO (REINGRESAR A #{cambioPendiente.sale.numero ?? "–"})
            </button>
          </div>
        </Modal>
      )}

      {entraJugador && (
        <Modal onClose={() => setEntraId(null)}>
          <h3
            className="font-display"
            style={{ marginBottom: 4, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
          >
            Sustitución
          </h3>
          <p style={{ marginBottom: 4, fontSize: 14 }}>
            Entra <strong>{verNombre(entraJugador.nombre)}</strong>. ¿Quién sale?
          </p>
          <p
            className="font-mono-tech"
            style={{ marginBottom: 12, fontSize: 12, color: cambios >= MAX_CAMBIOS ? RED : MUTED }}
          >
            CAMBIOS: {cambios}/{MAX_CAMBIOS}
            {cambios >= MAX_CAMBIOS ? " (LÍMITE ALCANZADO)" : ""}
          </p>
          {candidatosSalida.length < enCancha.length && (
            <p style={{ marginBottom: 10, fontSize: 13, color: MUTED }}>
              Filtrado por mismo sexo ({SEXO[entraJugador.sexo]?.sim}).{" "}
              <button
                type="button"
                onClick={() => setVerTodos(true)}
                className="font-mono-tech"
                style={{
                  border: "none",
                  background: "transparent",
                  padding: 0,
                  fontWeight: 700,
                  color: ACCENT_TEXT,
                  textDecoration: "underline",
                  cursor: "pointer",
                }}
              >
                VER TODOS
              </button>
            </p>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {candidatosSalida.map((x) => (
              <button
                key={x.p.id}
                type="button"
                onClick={() => {
                  entrar(entraJugador.id, x.p.id);
                  setSelId(entraJugador.id);
                  setEntraId(null);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 46,
                  border: `1px solid ${LINE}`,
                  background: INK,
                  color: TEXT,
                  padding: "0 12px",
                  textAlign: "left",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <span className="font-mono-tech" style={{ fontWeight: 800, color: ACCENT_TEXT }}>
                  #{dorsalDe(x)}
                </span>
                <span
                  style={{
                    minWidth: 0,
                    flex: 1,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {SEXO[x.p.sexo] && (
                    <span style={{ marginRight: 4, color: SEXO[x.p.sexo].color }}>
                      {SEXO[x.p.sexo].sim}
                    </span>
                  )}
                  Sale {verNombre(x.p.nombre)}
                  {x.s.zona ? ` · ${x.s.zona}` : ""}
                </span>
              </button>
            ))}
          </div>
          <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
            <button type="button" onClick={() => setEntraId(null)} style={btnGhost}>
              Cancelar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function DorsalModal({ player, habitual, actual, otros, onSave, onClose }) {
  const [valor, setValor] = useState(actual == null ? "" : String(actual));
  const clean = valor.trim();
  const invalido = clean !== "" && !/^\d{1,3}$/.test(clean);
  const repetidos =
    clean !== "" && !invalido ? otros.filter((o) => String(o.dorsal) === clean) : [];
  const guardar = () => {
    if (!invalido) onSave(clean === "" ? null : clean);
  };
  return (
    <Modal onClose={onClose}>
      <h3
        className="font-display"
        style={{ marginBottom: 4, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
      >
        Dorsal en este partido
      </h3>
      <p style={{ marginBottom: 14, fontSize: 14, color: MUTED }}>
        {verNombre(player.nombre)} · habitual:{" "}
        <strong style={{ color: TEXT }}>{habitual ?? "sin número"}</strong>. El cambio vale solo
        para hoy.
      </p>
      <input
        type="text"
        inputMode="numeric"
        maxLength={3}
        autoFocus
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && guardar()}
        placeholder={habitual != null ? `Habitual: ${habitual}` : "Número de hoy (ej: 00, 7)"}
        style={{ ...inputStyle, fontSize: 20, fontFamily: "'JetBrains Mono', monospace" }}
      />
      {invalido && (
        <p className="font-mono-tech" style={{ marginTop: 8, fontSize: 12, color: RED }}>
          Ingresá solo dígitos (ej: 00, 7, 14).
        </p>
      )}
      {repetidos.length > 0 && (
        <p style={{ marginTop: 8, fontSize: 13, color: GOLD }}>
          Ojo: ese número ya lo usa {repetidos.map((o) => verNombre(o.nombre)).join(", ")} en este
          partido.
        </p>
      )}
      <div
        style={{
          marginTop: 16,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "flex-end",
          gap: 8,
        }}
      >
        <button type="button" onClick={onClose} style={btnGhost}>
          Cancelar
        </button>
        {actual != null && (
          <button type="button" onClick={() => onSave(null)} style={btnGhost}>
            Volver al habitual
          </button>
        )}
        <button type="button" onClick={guardar} style={btnPrimary}>
          Guardar
        </button>
      </div>
    </Modal>
  );
}
