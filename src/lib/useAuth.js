import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { isSuperAdmin } from "./constants";

export function useAuth() {
  const [session, setSession] = useState(null);
  const [isOrganizer, setIsOrganizer] = useState(false);
  const [userRol, setUserRol] = useState("planillero");
  const [checking, setChecking] = useState(true);
  const [orgError, setOrgError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let mounted = true;
    let authEventReceived = false;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted || authEventReceived) return;
        setSession(data.session);
        if (!data.session) setChecking(false);
      })
      .catch(() => {
        if (mounted) setChecking(false);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      authEventReceived = true;
      if (mounted) setSession(s);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const sessionUserId = session?.user?.id ?? null;
  const sessionEmail = session?.user?.email ?? null;
  const appMeta = session?.user?.app_metadata || {};
  const qrMatchId = appMeta.qr_match_id || null;
  const qrScope = appMeta.qr_scope || "";
  const qrLabel = appMeta.qr_label || "";
  const isQrSession = Boolean(sessionUserId && qrMatchId && qrScope);

  useEffect(() => {
    if (!sessionUserId || isQrSession) {
      setIsOrganizer(false);
      setUserRol("planillero");
      setOrgError("");
      setChecking(false);
      return;
    }

    const admin = isSuperAdmin(sessionEmail);
    let cancelled = false;
    setChecking(true);

    supabase
      .from("organizers")
      .select("user_id, rol")
      .eq("user_id", sessionUserId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error && !admin) {
          console.error("organizers:", error);
          setOrgError(error.message);
        } else {
          setOrgError("");
        }
        setIsOrganizer(admin || !!data);
        setUserRol(admin ? "organizador" : data?.rol || "planillero");
        setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionUserId, sessionEmail, isQrSession, tick]);

  const redeemQrToken = useCallback(async (token) => {
    const { data, error } = await supabase.functions.invoke("redeem-match-qr", {
      body: { token },
    });
    if (error) {
      let message = error.message || "No se pudo conectar con la Edge Function redeem-match-qr.";
      try {
        if (error.context && typeof error.context.json === "function") {
          const parsed = await error.context.json();
          if (parsed?.error) message = parsed.error;
        }
      } catch {
        // Si no es JSON (ej. función no desplegada o bloqueada), mantenemos un mensaje claro
      }
      if (/failed to send a request to the edge function/i.test(message)) {
        message =
          "No se pudo conectar con la Edge Function `redeem-match-qr`. Verificá que esté desplegada en Supabase con --no-verify-jwt.";
      }
      return { error: new Error(message) };
    }
    if (!data?.email || !data?.password) {
      return { error: new Error(data?.error || "No se pudo validar el código QR.") };
    }
    const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });
    if (!signInErr && signInData?.session) {
      setSession(signInData.session);
    }
    return { data, error: signInErr };
  }, []);

  return {
    session,
    userId: session?.user?.id || null,
    userRol,
    isOrganizer,
    isQrSession,
    qrMatchId,
    qrScope,
    qrLabel,
    checking,
    orgError,
    recheck: () => setTick((n) => n + 1),
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signOut: () => supabase.auth.signOut(),
    redeemQrToken,
  };
}
