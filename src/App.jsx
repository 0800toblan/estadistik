import { useState, useEffect, useCallback, useRef } from "react";
import { loadDb, saveDiff } from "./lib/syncDb";
import { esFilaSucia, patchFila, upsertFila } from "./lib/realtimeMerge";
import TournamentView from "./components/TournamentView";
import TopNav from "./components/TopNav";
import PrivacyNotice from "./components/PrivacyNotice";
import DonationSplashModal from "./components/DonationSplashModal";
import { hasAcceptedPrivacy, savePrivacyConsent } from "./lib/consent";
import {
  canShowDonationSplash,
  isSafeMomentToShowInteractionSplash,
  isViewEligibleForInteraction,
  markDonationCtaClicked,
  markInteractionSplashShown,
  recordDonationInteraction,
  snoozeDonationSplash,
} from "./lib/donation";
import { PRIVACY_NOTICE_VERSION } from "./lib/privacy";
import { partidosDeCuartos } from "./lib/copa";
import { resumenCambios } from "./lib/saveRecovery";
import { fechaISOLocal } from "./lib/formatters";
import { pushViewHistory, popViewHistory, sameView } from "./lib/viewHistory";
import { QR_SCOPES } from "./lib/qrMatchAccess";
import HomeView from "./views/HomeView";
import MatchesView from "./views/MatchesView";
import NewMatchView from "./views/NewMatchView";
import MatchView from "./views/MatchView";
import StandingsView from "./views/StandingsView";
import TeamsView from "./views/TeamsView";
import StatsView from "./views/StatsView";
import FlyersView from "./views/FlyersView";
import SignaturesView from "./views/SignaturesView";
import FixtureGeneratorView from "./views/FixtureGeneratorView";
import LeaguesView from "./views/LeaguesView";
import UsersAdminView from "./views/UsersAdminView";
import TvView from "./views/TvView";
import {
  isAdminRole,
  SAVE_DELAY,
  INK,
  SURFACE,
  LINE,
  FLUOR,
  ACCENT_TEXT,
  GOLD,
  GOLD_SOFT,
  TEXT,
  MUTED,
  RED,
  DANGER_BG,
  MARQUEE_BG,
  btnPrimary,
  btnGhost,
} from "./lib/constants";
import {
  uid,
  esErrorDePermiso,
  explicarError,
  readStat,
  efectividad,
  migrate,
  teamName,
  teamsOf,
  matchesOf,
  matchScore,
} from "./lib/helpers";
// ---------- root ----------

export default function App({
  canEdit = false,
  userEmail = null,
  userId = null,
  userRol = "planillero",
  qrSession = null,
  redeemQrToken,
  onLogin,
  onLogout,
  theme = "dark",
  onToggleTheme,
}) {
  const [db, setDb] = useState(null);
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState(null);
  const [saveState, setSaveState] = useState("idle");
  const [saveError, setSaveError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [ligaId, setLigaId] = useState(null);
  const [view, _setView] = useState(() => {
    // Si ya hay un estado guardado en el historial al recargar, lo recupera
    return window.history.state?.view || { name: "home" };
  });
  const [privacyGateOpen, setPrivacyGateOpen] = useState(
    () => !hasAcceptedPrivacy(PRIVACY_NOTICE_VERSION),
  );
  const [privacyReviewOpen, setPrivacyReviewOpen] = useState(false);
  const [donationSplash, setDonationSplash] = useState(null);
  const [qrAuthState, setQrAuthState] = useState(() => {
    const hasQr =
      typeof window !== "undefined" &&
      Boolean(new URLSearchParams(window.location.search).get("qr"));
    return hasQr
      ? { status: "loading", scope: "", error: "" }
      : { status: "idle", scope: "", error: "" };
  });

  const acceptPrivacy = useCallback(() => {
    savePrivacyConsent(PRIVACY_NOTICE_VERSION);
    setPrivacyGateOpen(false);
  }, []);
  const openPrivacy = useCallback(() => setPrivacyReviewOpen(true), []);
  const closePrivacy = useCallback(() => setPrivacyReviewOpen(false), []);

  const viewRef = useRef(view);
  viewRef.current = view;
  const viewHistoryRef = useRef([]);
  const interactionCtxRef = useRef({});
  const donationTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const registerDonationInteraction = useCallback(
    (targetViewName, { allowPromptNow = false } = {}) => {
      if (!isViewEligibleForInteraction(targetViewName, interactionCtxRef.current)) return;
      const { reached } = recordDonationInteraction();
      if (
        reached &&
        allowPromptNow &&
        isSafeMomentToShowInteractionSplash(targetViewName, interactionCtxRef.current)
      ) {
        markInteractionSplashShown();
        if (donationTimerRef.current) clearTimeout(donationTimerRef.current);
        donationTimerRef.current = setTimeout(() => {
          if (mountedRef.current && canShowDonationSplash()) {
            setDonationSplash("interactions");
          }
        }, 350);
      }
    },
    [],
  );

  const trackFilterInteraction = useCallback(() => {
    registerDonationInteraction(viewRef.current?.name, { allowPromptNow: false });
  }, [registerDonationInteraction]);

  const buildViewUrl = (target) => {
    const hash =
      target?.name === "home"
        ? ""
        : `#${target.name}${target.matchId ? `/${target.matchId}` : target.teamId ? `/${target.teamId}` : ""}`;
    return `${window.location.pathname}${window.location.search}${hash}`;
  };

  // Envolvemos setView para que cada cambio de vista registre una entrada en el historial
  const setView = useCallback(
    (nextViewOrUpdater) => {
      const prev = viewRef.current;
      const next =
        typeof nextViewOrUpdater === "function" ? nextViewOrUpdater(prev) : nextViewOrUpdater;

      if (!sameView(prev, next)) {
        viewHistoryRef.current = pushViewHistory(viewHistoryRef.current, prev, next);
        window.history.pushState({ view: next }, "", buildViewUrl(next));
        registerDonationInteraction(next?.name, { allowPromptNow: true });
      }
      viewRef.current = next;
      _setView(next);
    },
    [registerDonationInteraction],
  );

  const goBack = useCallback(
    (fallback = { name: "home" }) => {
      const safeFallback =
        fallback && typeof fallback === "object" && typeof fallback.name === "string"
          ? fallback
          : { name: "home" };
      const prev = viewRef.current;
      const { target, nextStack } = popViewHistory(viewHistoryRef.current, safeFallback);
      viewHistoryRef.current = nextStack;
      if (!sameView(prev, target)) {
        window.history.pushState({ view: target }, "", buildViewUrl(target));
        registerDonationInteraction(target?.name, { allowPromptNow: true });
      }
      viewRef.current = target;
      _setView(target);
    },
    [registerDonationInteraction],
  );

  // Escuchar el botón "Atrás" / "Adelante" del navegador, mouse o celular
  useEffect(() => {
    if (!window.history.state?.view) {
      window.history.replaceState({ view: { name: "home" } }, "", window.location.href);
    }

    const onPopState = (event) => {
      const target = event.state?.view || { name: "home" };
      const top = viewHistoryRef.current[viewHistoryRef.current.length - 1];
      if (sameView(top, target)) {
        viewHistoryRef.current = viewHistoryRef.current.slice(0, -1);
      } else if (target.name === "home") {
        viewHistoryRef.current = [];
      }
      _setView(target);
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // isAdmin: true únicamente para cuentas con rol = 'admin' en public.organizers
  const isAdmin = canEdit && isAdminRole(userRol);
  const canWriteAny = Boolean(canEdit || qrSession?.isQrSession);

  interactionCtxRef.current = {
    canWriteAny,
    isQrSession: Boolean(qrSession?.isQrSession),
    isTvMode:
      typeof window !== "undefined" &&
      Boolean(new URLSearchParams(window.location.search).get("tv")),
    privacyGateOpen,
    privacyReviewOpen,
    alreadyOpen: Boolean(donationSplash),
  };

  const dbRef = useRef(db);
  dbRef.current = db;
  const pendingRef = useRef(null);
  const inFlightRef = useRef(null);
  const realtimeOpsDuringFlushRef = useRef([]);
  const timerRef = useRef(null);
  const savedTimerRef = useRef(null);
  const savingRef = useRef(false);
  const syncedRef = useRef(null);
  const prevAuthRef = useRef({ canEdit: canWriteAny, userId });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      if (donationTimerRef.current) clearTimeout(donationTimerRef.current);
    };
  }, []);

  const triggerDonationSplash = useCallback((source) => {
    if (!canShowDonationSplash()) return;
    if (donationTimerRef.current) clearTimeout(donationTimerRef.current);
    donationTimerRef.current = setTimeout(() => {
      if (mountedRef.current && canShowDonationSplash()) {
        markInteractionSplashShown();
        setDonationSplash(source);
      }
    }, 450);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await loadDb();
        if (cancelled) return;
        if (!raw) {
          setStatus("error");
          return;
        }
        syncedRef.current = raw;
        const migrated = migrate(raw);
        dbRef.current = migrated;
        setDb(migrated);
        setLigaId(migrated.leagues[0]?.id ?? null);
        setStatus("ready");
      } catch (e) {
        if (cancelled) return;
        console.error(e);
        setLoadError(e?.message || String(e));
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Vuelve a leer la base. Se usa cuando la base rechaza un guardado: no
  // alcanza con reintentar porque el cambio rechazado queda para siempre en el
  // diff y bloquea todos los guardados siguientes.
  const recargarDesdeServidor = useCallback(async () => {
    const raw = await loadDb();
    if (!raw) return false;
    syncedRef.current = raw;
    const migrated = migrate(raw);
    setDb(migrated);
    setLigaId((actual) =>
      migrated.leagues.some((l) => l.id === actual) ? actual : migrated.leagues[0]?.id,
    );
    return true;
  }, []);

  const flush = useCallback(async () => {
    if (savingRef.current) return;
    const data = pendingRef.current;
    if (data === null) return;
    savingRef.current = true;
    inFlightRef.current = data;
    pendingRef.current = null;
    realtimeOpsDuringFlushRef.current = [];
    let ok = false,
      lastErr = null,
      recuperado = false;
    try {
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        try {
          await saveDiff(syncedRef.current, data);
          let nextSynced = data;
          for (const op of realtimeOpsDuringFlushRef.current) {
            if (op.type === "match") {
              nextSynced = { ...nextSynced, matches: patchFila(nextSynced.matches, op.row) };
            } else if (op.type === "stat") {
              nextSynced = { ...nextSynced, stats: upsertFila(nextSynced.stats, op.row) };
            } else if (op.type === "removeStat") {
              nextSynced = {
                ...nextSynced,
                stats: nextSynced.stats.filter((s) => s.id !== op.statId),
              };
            } else if (op.type === "clearMatchStats") {
              nextSynced = {
                ...nextSynced,
                stats: nextSynced.stats.filter((s) => s.partido_id !== op.matchId),
              };
            }
          }
          syncedRef.current = nextSynced;
          ok = true;
        } catch (e) {
          lastErr = e;
          console.error("Error al guardar:", e);
          if (esErrorDePermiso(e)) {
            const resumen = resumenCambios(syncedRef.current, data);
            try {
              if (await recargarDesdeServidor()) {
                recuperado = true;
                setSaveError("");
                setSaveState("idle");
                setSaveNotice(
                  `La base rechazó el guardado por permisos: ${resumen || "los cambios"}. ` +
                    "Se descartaron y se volvieron a cargar los datos del servidor.",
                );
              }
            } catch (err) {
              console.error("No se pudo recargar tras el rechazo:", err);
            }
            break;
          }
        }
        if (!ok) await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      }
    } finally {
      savingRef.current = false;
      inFlightRef.current = null;
      realtimeOpsDuringFlushRef.current = [];
    }
    if (!mountedRef.current) return;
    if (recuperado) {
      // Lo que quedara pendiente se armó sobre el estado rechazado: se descarta
      // con el cambio que no se pudo guardar para no reintentarlo en loop.
      pendingRef.current = null;
      return;
    }
    if (!ok) {
      if (pendingRef.current === null) pendingRef.current = data;
      setSaveError(explicarError(lastErr));
      setSaveState("error");
      if (!esErrorDePermiso(lastErr)) timerRef.current = setTimeout(flush, 4000);
      return;
    }
    setSaveError("");
    if (pendingRef.current !== null) {
      timerRef.current = setTimeout(flush, SAVE_DELAY);
      setSaveState("pending");
    } else {
      setSaveState("saved");
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setSaveState((st) => (st === "saved" ? "idle" : st));
      }, 2500);
    }
  }, [recargarDesdeServidor]);

  useEffect(() => {
    const guardarYa = () => {
      if (pendingRef.current === null) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      flush();
    };
    const alOcultar = () => {
      if (document.visibilityState === "hidden") guardarYa();
    };
    const alCerrar = (e) => {
      if (pendingRef.current !== null || savingRef.current) {
        guardarYa();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", alOcultar);
    window.addEventListener("pagehide", guardarYa);
    window.addEventListener("beforeunload", alCerrar);
    return () => {
      document.removeEventListener("visibilitychange", alOcultar);
      window.removeEventListener("pagehide", guardarYa);
      window.removeEventListener("beforeunload", alCerrar);
    };
  }, [flush]);

  useEffect(() => {
    const prevAuth = prevAuthRef.current;
    const cambioUsuario = prevAuth.userId && prevAuth.userId !== userId;
    const cerroEdicion = prevAuth.canEdit && !canWriteAny;
    prevAuthRef.current = { canEdit: canWriteAny, userId };

    if (cambioUsuario || cerroEdicion) {
      pendingRef.current = null;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setSaveState("idle");
      setSaveError("");
      return;
    }

    if (canWriteAny && pendingRef.current !== null && !savingRef.current) flush();
  }, [canWriteAny, userId, flush]);

  const qrStartedRef = useRef(false);

  // Canje automático de QR al entrar con ?match=<id>&qr=<token>
  useEffect(() => {
    if (qrStartedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const qrToken = params.get("qr");
    const matchParam = params.get("match");
    if (!qrToken && !matchParam) return;
    qrStartedRef.current = true;

    if (!qrToken && matchParam) {
      setView({ name: "match", matchId: matchParam });
      return;
    }

    (async () => {
      try {
        if (!redeemQrToken) return;
        setQrAuthState({ status: "loading", scope: "", error: "" });
        const res = await redeemQrToken(qrToken);
        // Limpiamos ?qr= de la URL para no dejar el token en el historial
        const cleanParams = new URLSearchParams(window.location.search);
        cleanParams.delete("qr");
        const targetMatch = res?.data?.match_id || matchParam;
        if (targetMatch) cleanParams.set("match", targetMatch);
        const nextSearch = cleanParams.toString();
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`,
        );

        if (res?.error) {
          setQrAuthState({
            status: "error",
            scope: "",
            error: res.error.message || "El código QR no es válido o venció.",
          });
          return;
        }
        const scopeKey = res?.data?.scope || "";
        const scopeInfo = QR_SCOPES[scopeKey] || null;
        if (targetMatch) {
          setView({ name: "match", matchId: targetMatch });
        }
        setQrAuthState({ status: "success", scope: scopeKey, error: "" });
        setToast(`Acceso habilitado: ${scopeInfo?.shortLabel || "PLANILLA"}`);
        setTimeout(() => {
          setQrAuthState((prev) =>
            prev.status === "success" ? { ...prev, status: "idle" } : prev,
          );
        }, 650);
      } catch (err) {
        setQrAuthState({
          status: "error",
          scope: "",
          error: err?.message || "No se pudo iniciar la sesión QR.",
        });
      }
    })();
  }, [redeemQrToken, setView]);

  const syncMatchRow = useCallback((row) => {
    if (!row?.id) return;
    if (savingRef.current) {
      realtimeOpsDuringFlushRef.current.push({ type: "match", row });
    }
    if (syncedRef.current) {
      syncedRef.current = {
        ...syncedRef.current,
        matches: patchFila(syncedRef.current.matches, row),
      };
    }
    if (pendingRef.current) {
      pendingRef.current = {
        ...pendingRef.current,
        matches: patchFila(pendingRef.current.matches, row),
      };
    }
    setDb((prev) => {
      const next = { ...prev, matches: patchFila(prev.matches, row) };
      dbRef.current = next;
      return next;
    });
  }, []);

  const syncStatRow = useCallback((row) => {
    if (!row?.id) return;
    if (savingRef.current) {
      realtimeOpsDuringFlushRef.current.push({ type: "stat", row });
    }
    const prevSynced = syncedRef.current?.stats || [];
    const sucia =
      esFilaSucia(row.id, prevSynced, pendingRef.current?.stats) ||
      esFilaSucia(row.id, prevSynced, inFlightRef.current?.stats);
    if (syncedRef.current) {
      syncedRef.current = { ...syncedRef.current, stats: upsertFila(prevSynced, row) };
    }
    if (sucia) return;
    if (pendingRef.current) {
      pendingRef.current = {
        ...pendingRef.current,
        stats: upsertFila(pendingRef.current.stats, row),
      };
    }
    setDb((prev) => {
      const next = { ...prev, stats: upsertFila(prev.stats, row) };
      dbRef.current = next;
      return next;
    });
  }, []);

  const removeStatRow = useCallback((statId) => {
    if (!statId) return;
    if (savingRef.current) {
      realtimeOpsDuringFlushRef.current.push({ type: "removeStat", statId });
    }
    const prevSynced = syncedRef.current?.stats || [];
    const sucia =
      esFilaSucia(statId, prevSynced, pendingRef.current?.stats) ||
      esFilaSucia(statId, prevSynced, inFlightRef.current?.stats);
    const filterList = (list) => list.filter((s) => s.id !== statId);
    if (syncedRef.current) {
      syncedRef.current = { ...syncedRef.current, stats: filterList(prevSynced) };
    }
    if (sucia) return;
    if (pendingRef.current) {
      pendingRef.current = {
        ...pendingRef.current,
        stats: filterList(pendingRef.current.stats),
      };
    }
    setDb((prev) => {
      const next = { ...prev, stats: filterList(prev.stats) };
      dbRef.current = next;
      return next;
    });
  }, []);

  const clearMatchStats = useCallback((matchId) => {
    if (!matchId) return;
    if (savingRef.current) {
      realtimeOpsDuringFlushRef.current.push({ type: "clearMatchStats", matchId });
    }
    const filterList = (list) => list.filter((s) => s.partido_id !== matchId);
    if (syncedRef.current) {
      syncedRef.current = { ...syncedRef.current, stats: filterList(syncedRef.current.stats) };
    }
    if (pendingRef.current) {
      pendingRef.current = {
        ...pendingRef.current,
        stats: filterList(pendingRef.current.stats),
      };
    }
    setDb((prev) => {
      const next = { ...prev, stats: filterList(prev.stats) };
      dbRef.current = next;
      return next;
    });
  }, []);

  const commit = useCallback(
    (updater) => {
      if (!canWriteAny) {
        setToast("Ingresá como organizador o planillero para editar.");
        return;
      }
      const prev = dbRef.current;
      const next = typeof updater === "function" ? updater(prev) : updater;
      dbRef.current = next;
      pendingRef.current = next;
      setDb(next);
      setSaveState("pending");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, SAVE_DELAY);
    },
    [flush, canWriteAny],
  );
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (qrAuthState.status !== "idle") {
    const scopeInfo = QR_SCOPES[qrAuthState.scope] || null;
    const isErr = qrAuthState.status === "error";
    const isOk = qrAuthState.status === "success";
    return (
      <div
        style={{
          background: INK,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          color: TEXT,
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 420,
            border: `1px solid ${isErr ? RED : LINE}`,
            background: SURFACE,
            padding: 28,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
            <span
              className="font-mono-tech"
              style={{
                padding: "4px 9px",
                background: FLUOR,
                color: "#0A0D0E",
                fontWeight: 900,
                fontSize: 12,
              }}
            >
              EST
            </span>
            <span
              className="font-mono-tech"
              style={{ fontSize: 11, letterSpacing: "0.14em", color: MUTED }}
            >
              SYS.AUTH // QR_MESA
            </span>
          </div>

          {isErr ? (
            <>
              <p
                className="font-display"
                style={{ fontSize: 20, fontWeight: 900, color: RED, marginBottom: 8 }}
              >
                ACCESO QR DENEGADO
              </p>
              <p style={{ fontSize: 14, color: TEXT, marginBottom: 18 }}>{qrAuthState.error}</p>
              <button
                type="button"
                onClick={() => setQrAuthState({ status: "idle", scope: "", error: "" })}
                className="font-mono-tech"
                style={{ ...btnPrimary, width: "100%", minHeight: 44 }}
              >
                IR AL INICIO
              </button>
            </>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                <div
                  className={isOk ? undefined : "animate-spin"}
                  style={{
                    height: 22,
                    width: 22,
                    flexShrink: 0,
                    borderRadius: 9999,
                    border: `2px solid ${ACCENT_TEXT}`,
                    borderTopColor: isOk ? ACCENT_TEXT : "transparent",
                  }}
                />
                <p
                  className="font-display"
                  style={{ fontSize: 19, fontWeight: 900, letterSpacing: "-0.01em" }}
                >
                  {isOk ? "ACCESO CONCEDIDO" : "LOGUEÁNDOSE EN PLANILLA..."}
                </p>
              </div>
              <div
                className="font-mono-tech"
                style={{
                  background: INK,
                  border: `1px solid ${LINE}`,
                  padding: "10px 12px",
                  fontSize: 11,
                  color: MUTED,
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                }}
              >
                <span>&gt; VERIFICANDO_TOKEN_QR... {isOk ? "OK" : "..."}</span>
                <span>&gt; INICIANDO_SESIÓN_MESA... {isOk ? "OK" : "..."}</span>
                <span>
                  &gt; CARGANDO_VISTA:{" "}
                  <strong style={{ color: ACCENT_TEXT }}>
                    {scopeInfo?.shortLabel || "ASIGNADA"}
                  </strong>
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        style={{
          background: INK,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
        }}
      >
        <div
          style={{ maxWidth: 480, border: `1px solid ${LINE}`, background: SURFACE, padding: 28 }}
        >
          <p
            className="font-mono-tech"
            style={{ fontSize: 11, color: RED, letterSpacing: "0.12em" }}
          >
            SYS.ERROR // CONNECTION_FAILED
          </p>
          <p style={{ marginTop: 8, fontSize: 15, color: TEXT }}>
            No se pudieron cargar los datos de Supabase. Revisá tu conexión y recargá la página.
          </p>
          {loadError && (
            <p
              className="font-mono-tech"
              style={{ marginTop: 12, fontSize: 12, color: RED, wordBreak: "break-word" }}
            >
              {loadError}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (status === "loading" || !db) {
    return (
      <div
        style={{
          background: INK,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            className="animate-spin"
            style={{
              margin: "0 auto 16px",
              height: 36,
              width: 36,
              borderRadius: 9999,
              border: `2px solid ${ACCENT_TEXT}`,
              borderTopColor: "transparent",
            }}
          />
          <p
            className="font-mono-tech"
            style={{ fontSize: 12, letterSpacing: "0.14em", color: MUTED }}
          >
            SYNCING SUPABASE_DB...
          </p>
        </div>
      </div>
    );
  }

  if (privacyGateOpen && !qrSession?.isQrSession) {
    return <PrivacyNotice open mode="gate" onAccept={acceptPrivacy} />;
  }

  const liga = db.leagues.find((l) => l.id === ligaId) || db.leagues[0];

  const isLigaOrganizer =
    isAdmin ||
    (canEdit &&
      Boolean(liga?.organizador_id ? liga.organizador_id === userId : userRol === "organizador"));
  const canAccessSignatures = Boolean(
    isAdmin || isLigaOrganizer || (canEdit && userRol === "organizador"),
  );

  const handleGenerateCupMatches = (lockedSlots) => {
    if (!isLigaOrganizer || !liga) return;

    const hoy = fechaISOLocal();
    const aCrear = (existentes) =>
      partidosDeCuartos({
        lockedSlots,
        ligaId: liga.id,
        fecha: hoy,
        existentes,
        idDe: () => uid("m"),
      });

    const nuevos = aCrear(db.matches);
    if (nuevos.length === 0) {
      setToast("Los partidos de cuartos ya están creados.");
      return;
    }

    const detalle = nuevos
      .map((m) => `${teamName(db, m.equipo_a_id)} vs ${teamName(db, m.equipo_b_id)}`)
      .join("\n");
    const confirmado = window.confirm(
      `Crear en la planilla:\n\n${detalle}\n\nQuedan en estado pendiente.`,
    );
    if (!confirmado) return;

    commit((prev) => {
      const paraAgregar = aCrear(prev.matches);
      if (paraAgregar.length === 0) return prev;
      return { ...prev, matches: [...prev.matches, ...paraAgregar] };
    });
    setToast(`${nuevos.length} partido(s) de cuartos creado(s) en la planilla.`);
  };

  const ctx = {
    db,
    commit,
    syncMatchRow,
    syncStatRow,
    removeStatRow,
    clearMatchStats,
    setView,
    goBack,
    setToast,
    liga,
    ligaId: liga?.id ?? null,
    canEdit,
    isAdmin,
    isLigaOrganizer,
    userEmail,
    userId,
    qrSession,
    onOpenPrivacy: openPrivacy,
    onTriggerDonation: triggerDonationSplash,
    onTrackInteraction: trackFilterInteraction,
  };

  const tvMatchId = new URLSearchParams(window.location.search).get("tv");
  if (tvMatchId) {
    return (
      <TvView
        db={db}
        matchId={tvMatchId}
        syncMatchRow={syncMatchRow}
        syncStatRow={syncStatRow}
        removeStatRow={removeStatRow}
        clearMatchStats={clearMatchStats}
      />
    );
  }

  return (
    <div style={{ background: INK, minHeight: "100dvh", color: TEXT }}>
      <TopNav
        view={view}
        setView={setView}
        saveState={saveState}
        db={db}
        liga={liga}
        setLigaId={setLigaId}
        canEdit={canEdit}
        isAdmin={isAdmin}
        isLigaOrganizer={isLigaOrganizer}
        canAccessSignatures={canAccessSignatures}
        qrSession={qrSession}
        userEmail={userEmail}
        onLogin={onLogin}
        onLogout={onLogout}
        onOpenPrivacy={openPrivacy}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
      <main
        style={{
          width: "100%",
          maxWidth: view.name === "teams" ? "none" : view.name === "home" ? 1560 : 1380,
          margin: "0 auto",
          padding: "24px clamp(16px, 3vw, 48px) 64px",
        }}
      >
        {view.name === "home" && (
          <HomeView
            {...ctx}
            user={ctx.canEdit}
            onOpenLogin={onLogin}
            onOpenAdmin={() => setView({ name: "users" })}
          />
        )}
        {view.name === "new" && (canEdit ? <NewMatchView {...ctx} /> : <HomeView {...ctx} />)}
        {view.name === "matches" && <MatchesView {...ctx} />}
        {view.name === "match" && <MatchView {...ctx} matchId={view.matchId} />}
        {view.name === "teams" && (
          <TeamsView {...ctx} teamId={view.teamId} teamsOf={teamsOf} uid={uid} />
        )}
        {view.name === "stats" && (
          <StatsView
            {...ctx}
            matchesOf={matchesOf}
            teamsOf={teamsOf}
            teamName={teamName}
            matchScore={matchScore}
            readStat={readStat}
            efectividad={efectividad}
          />
        )}
        {view.name === "flyers" &&
          (canEdit ? (
            <FlyersView {...ctx} initialPreset={view.preset || "tops"} />
          ) : (
            <HomeView
              {...ctx}
              user={ctx.canEdit}
              onOpenLogin={onLogin}
              onOpenAdmin={() => setView({ name: "users" })}
            />
          ))}
        {view.name === "signatures" &&
          (canAccessSignatures ? (
            <SignaturesView
              {...ctx}
              matchesOf={matchesOf}
              teamName={teamName}
              matchScore={matchScore}
            />
          ) : (
            <HomeView {...ctx} />
          ))}
        {view.name === "standings" && (
          <StandingsView {...ctx} teamsOf={teamsOf} matchesOf={matchesOf} matchScore={matchScore} />
        )}
        {view.name === "leagues" && (
          <LeaguesView
            {...ctx}
            setLigaId={setLigaId}
            teamsOf={teamsOf}
            matchesOf={matchesOf}
            uid={uid}
          />
        )}
        {view.name === "users" && (isAdmin ? <UsersAdminView {...ctx} /> : <HomeView {...ctx} />)}
        {view.name === "fixture" &&
          (isLigaOrganizer ? (
            <FixtureGeneratorView {...ctx} teamsOf={teamsOf} teamName={teamName} uid={uid} />
          ) : (
            <HomeView {...ctx} />
          ))}
        {view.name === "tournament" && (
          <TournamentView
            liga={liga}
            teams={teamsOf(db, ligaId)}
            matches={matchesOf(db, ligaId)}
            getScore={(matchId, teamId) => matchScore(db, matchId, teamId)}
            canEdit={isLigaOrganizer}
            onOpenMatch={(matchId) => setView({ name: "match", matchId })}
            onGenerateCupMatches={handleGenerateCupMatches}
          />
        )}
      </main>

      {saveNotice && (
        <div
          role="status"
          style={{
            position: "fixed",
            left: 12,
            right: 12,
            top: 12,
            zIndex: 56,
            maxWidth: 560,
            margin: "0 auto",
            border: `1px solid ${GOLD}`,
            background: GOLD_SOFT,
            color: TEXT,
            padding: "14px 16px",
          }}
        >
          <p className="font-mono-tech" style={{ fontSize: 12, fontWeight: 800, color: GOLD }}>
            SYNC_DESCARTADO // SIN PERMISO
          </p>
          <p style={{ marginTop: 4, fontSize: 13, color: TEXT }}>{saveNotice}</p>
          <button
            type="button"
            onClick={() => setSaveNotice("")}
            style={{ ...btnGhost, marginTop: 12 }}
          >
            Entendido
          </button>
        </div>
      )}

      {saveState === "error" && (
        <div
          role="alert"
          style={{
            position: "fixed",
            left: 12,
            right: 12,
            bottom: 12,
            zIndex: 55,
            maxWidth: 560,
            margin: "0 auto",
            border: `1px solid ${RED}`,
            background: DANGER_BG,
            color: TEXT,
            padding: "14px 16px",
          }}
        >
          <p className="font-mono-tech" style={{ fontSize: 12, fontWeight: 800, color: RED }}>
            SYNC_ERROR // CAMBIOS PENDIENTES
          </p>
          <p style={{ marginTop: 4, fontSize: 13, color: TEXT }}>{saveError}</p>
          <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                if (timerRef.current) clearTimeout(timerRef.current);
                flush();
              }}
              style={{ ...btnPrimary, padding: "8px 14px" }}
            >
              Reintentar ahora
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Se van a perder los cambios que no se guardaron. ¿Recargar igual?",
                  )
                ) {
                  pendingRef.current = null;
                  window.location.reload();
                }
              }}
              style={btnGhost}
            >
              Descartar y recargar
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 16,
            display: "flex",
            justifyContent: "center",
            padding: "0 16px",
            zIndex: 50,
          }}
        >
          <div
            className="font-mono-tech"
            style={{
              border: `1px solid ${LINE}`,
              background: MARQUEE_BG,
              padding: "10px 16px",
              fontSize: 12,
              color: FLUOR,
            }}
          >
            [SYS] {toast}
          </div>
        </div>
      )}
      <PrivacyNotice open={privacyReviewOpen} mode="review" onClose={closePrivacy} />
      <DonationSplashModal
        open={Boolean(donationSplash)}
        source={donationSplash || "general"}
        onClose={() => setDonationSplash(null)}
        onSupportClick={() => markDonationCtaClicked()}
        onSnooze={() => {
          snoozeDonationSplash();
          setDonationSplash(null);
        }}
      />
    </div>
  );
}
