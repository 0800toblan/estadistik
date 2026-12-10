import { useEffect, useState } from "react";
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

  useEffect(() => {
    if (!sessionUserId) {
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
  }, [sessionUserId, sessionEmail, tick]);

  return {
    session,
    userId: session?.user?.id || null,
    userRol,
    isOrganizer,
    checking,
    orgError,
    recheck: () => setTick((n) => n + 1),
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signOut: () => supabase.auth.signOut(),
  };
}
