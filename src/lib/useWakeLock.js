import { useEffect, useState } from "react";

/**
 * Controlador puro de Screen Wake Lock (testeable sin DOM real).
 */
export function createWakeLockController({
  nav = typeof navigator !== "undefined" ? navigator : undefined,
  doc = typeof document !== "undefined" ? document : undefined,
  onActiveChange = () => {},
} = {}) {
  const supported = Boolean(
    nav && "wakeLock" in nav && typeof nav.wakeLock?.request === "function",
  );

  let cancelled = false;
  let sentinel = null;
  let inFlightRequest = null;

  const setActive = (val) => {
    if (!cancelled) onActiveChange(val);
  };

  const requestLock = async () => {
    if (!supported || cancelled || sentinel) return false;
    if (inFlightRequest) return inFlightRequest;
    if (doc && doc.visibilityState === "hidden") return false;
    inFlightRequest = (async () => {
      try {
        const nextSentinel = await nav.wakeLock.request("screen");
        if (cancelled || sentinel) {
          try {
            await nextSentinel.release();
          } catch {
            // Ignorar errores al liberar
          }
          return Boolean(sentinel && !cancelled);
        }
        sentinel = nextSentinel;
        setActive(true);
        nextSentinel.addEventListener?.("release", () => {
          if (sentinel === nextSentinel) {
            sentinel = null;
            setActive(false);
          }
        });
        return true;
      } catch {
        setActive(false);
        return false;
      } finally {
        inFlightRequest = null;
      }
    })();
    return inFlightRequest;
  };

  const handleVisibilityChange = () => {
    if (doc && doc.visibilityState === "visible") {
      requestLock();
    }
  };

  const start = () => {
    if (!supported) {
      onActiveChange(false);
      return () => {};
    }
    requestLock();
    doc?.addEventListener?.("visibilitychange", handleVisibilityChange);
    return async () => {
      cancelled = true;
      doc?.removeEventListener?.("visibilitychange", handleVisibilityChange);
      const current = sentinel;
      sentinel = null;
      if (current) {
        try {
          await current.release();
        } catch {
          // Ignorar errores al liberar
        }
      }
      onActiveChange(false);
    };
  };

  return { supported, start, requestLock };
}

/**
 * Mantiene la pantalla encendida (Screen Wake Lock API) mientras `enabled` sea true.
 * Re-adquiere el bloqueo automáticamente cuando la pestaña vuelve a estar visible.
 * Si el navegador no soporta `navigator.wakeLock`, falla de forma silenciosa.
 */
export function useWakeLock(enabled) {
  const supported =
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    typeof navigator.wakeLock?.request === "function";

  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!enabled || !supported) {
      setActive(false);
      return;
    }
    const controller = createWakeLockController({ onActiveChange: setActive });
    const stop = controller.start();
    return () => {
      stop();
    };
  }, [enabled, supported]);

  return { supported, active };
}
