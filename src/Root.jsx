import React, { useEffect, useRef, useState } from "react";
import { Terminal, ShieldAlert, KeyRound, X, Check, LogOut } from "lucide-react";
import App from "./App";
import { useAuth } from "./lib/useAuth";
import { useTheme } from "./lib/useTheme";
import {
  ACCENT_TEXT,
  FAINT,
  FLUOR,
  INK,
  LINE,
  MODAL_BACKDROP,
  MUTED,
  ON_FLUOR,
  RED,
  RED_SOFT,
  SURFACE,
  TEXT,
} from "./lib/constants";

const loginError = (err) => {
  const m = (err.message || "").toLowerCase();
  if (m.includes("email not confirmed"))
    return "Tu email todavía no está confirmado. Confirmalo en Supabase: Authentication → Users.";
  if (m.includes("invalid login")) return "Credenciales inválidas: email o contraseña incorrectos.";
  if (m.includes("failed to fetch") || m.includes("network"))
    return "Sin conexión con Supabase. Revisá las variables de entorno.";
  return err.message || "Error de autenticación.";
};

export default function Root() {
  const {
    session,
    userId,
    userRol,
    isOrganizer,
    isQrSession,
    qrMatchId,
    qrScope,
    qrLabel,
    checking,
    orgError,
    recheck,
    signIn,
    signOut,
    redeemQrToken,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (isOrganizer) setShowLogin(false);
  }, [isOrganizer]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error: err } = await signIn(email.trim(), password);
    setBusy(false);
    if (err) setError(loginError(err));
  };

  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyUid = async () => {
    if (!session?.user?.id || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(session.user.id);
      setCopiedId(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Ignorar si el navegador bloquea acceso al portapapeles
    }
  };

  return (
    <>
      <App
        canEdit={Boolean(isOrganizer)}
        userEmail={session?.user?.email ?? null}
        userId={userId ?? session?.user?.id ?? null}
        userRol={userRol ?? "planillero"}
        qrSession={{ isQrSession, qrMatchId, qrScope, qrLabel }}
        redeemQrToken={redeemQrToken}
        onLogin={() => setShowLogin(true)}
        onLogout={signOut}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {showLogin && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center backdrop-blur-[2px] p-4 sm:items-center"
          style={{ background: MODAL_BACKDROP }}
          onClick={() => setShowLogin(false)}
        >
          <div
            className="w-full max-w-md border shadow-2xl"
            style={{ borderColor: LINE, background: INK, color: TEXT }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera técnica Suiza / Terminal */}
            <div
              className="flex items-center justify-between border-b px-5 py-3.5"
              style={{ borderColor: LINE, background: SURFACE }}
            >
              <div className="flex items-center gap-2.5 font-mono-tech text-[11px] tracking-[0.14em] uppercase">
                <span className="inline-block h-2 w-2" style={{ background: FLUOR }} />
                <span className="font-bold" style={{ color: ACCENT_TEXT }}>
                  SYS.AUTH
                </span>
                <span style={{ color: FAINT }}>{"//"}</span>
                <span style={{ color: MUTED }}>SUPABASE_RLS</span>
              </div>
              <button
                type="button"
                onClick={() => setShowLogin(false)}
                aria-label="Cerrar ventana de acceso"
                className="flex h-8 w-8 items-center justify-center border cursor-pointer"
                style={{ borderColor: LINE, background: INK, color: MUTED }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6">
              <div className="mb-6 border-b pb-4" style={{ borderColor: LINE }}>
                <p
                  className="font-mono-tech text-[11px] tracking-[0.12em] uppercase"
                  style={{ color: MUTED }}
                >
                  [00] CONTROL DE ACCESO
                </p>
                <h2
                  className="font-display mt-1 text-2xl font-black tracking-[-0.03em] uppercase"
                  style={{ color: TEXT }}
                >
                  INGRESO ORGANIZADORES
                  <span className="cursor-blink" style={{ color: ACCENT_TEXT }}>
                    _
                  </span>
                </h2>
              </div>

              {session && !checking && !isOrganizer ? (
                <div className="space-y-4">
                  <div className="border p-3.5" style={{ borderColor: RED, background: RED_SOFT }}>
                    <div
                      className="flex items-center gap-2 font-mono-tech text-xs font-bold uppercase"
                      style={{ color: RED }}
                    >
                      <ShieldAlert size={16} />
                      <span>ACCESS_DENIED // PERMISO PENDIENTE</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed" style={{ color: TEXT }}>
                      Sesión iniciada como <strong>{session.user.email}</strong>, pero tu usuario
                      aún no figura en la tabla{" "}
                      <code className="font-mono-tech font-bold" style={{ color: ACCENT_TEXT }}>
                        public.organizers
                      </code>
                      .
                    </p>
                    {orgError && (
                      <p className="mt-2 font-mono-tech text-[11px]" style={{ color: RED }}>
                        ERR: {orgError}
                      </p>
                    )}
                  </div>

                  <div>
                    <div
                      className="mb-1 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.12em] uppercase"
                      style={{ color: MUTED }}
                    >
                      <span>USER_UUID (ENVIAR AL ADMIN)</span>
                      <button
                        type="button"
                        onClick={copyUid}
                        className="hover:underline cursor-pointer font-bold"
                        style={{ color: ACCENT_TEXT }}
                      >
                        {copiedId ? "[COPIADO]" : "[COPIAR_ID]"}
                      </button>
                    </div>
                    <p
                      className="select-all break-all border p-2.5 font-mono-tech text-xs"
                      style={{ borderColor: LINE, background: SURFACE, color: ACCENT_TEXT }}
                    >
                      {session.user.id}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={signOut}
                      className="flex items-center justify-center gap-2 border px-4 py-3 font-mono-tech text-xs font-bold uppercase cursor-pointer"
                      style={{ borderColor: LINE, background: SURFACE, color: MUTED }}
                    >
                      <LogOut size={14} /> SALIR
                    </button>
                    <button
                      type="button"
                      onClick={recheck}
                      className="flex items-center justify-center gap-2 px-4 py-3 font-mono-tech text-xs font-extrabold uppercase cursor-pointer"
                      style={{ background: FLUOR, color: ON_FLUOR, border: `1px solid ${LINE}` }}
                    >
                      <Check size={14} /> VERIFICAR
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-4">
                  <div>
                    <label
                      className="mb-1.5 flex items-center justify-between font-mono-tech text-[11px] tracking-[0.1em] uppercase"
                      style={{ color: MUTED }}
                    >
                      <span>[01] IDENTIFICADOR_EMAIL</span>
                      <Terminal size={13} style={{ color: ACCENT_TEXT }} />
                    </label>
                    <div
                      className="relative flex items-center border"
                      style={{ borderColor: LINE, background: SURFACE }}
                    >
                      <span
                        className="pl-3 font-mono-tech text-sm font-bold"
                        style={{ color: ACCENT_TEXT }}
                      >
                        &gt;
                      </span>
                      <input
                        className="w-full bg-transparent px-3 py-3 font-mono-tech text-sm outline-none"
                        style={{ color: TEXT }}
                        type="email"
                        autoComplete="email"
                        placeholder="organizador@club.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      className="mb-1.5 flex items-center justify-between font-mono-tech text-[11px] tracking-[0.1em] uppercase"
                      style={{ color: MUTED }}
                    >
                      <span>[02] CLAVE_ACCESO</span>
                      <KeyRound size={13} style={{ color: MUTED }} />
                    </label>
                    <div
                      className="relative flex items-center border"
                      style={{ borderColor: LINE, background: SURFACE }}
                    >
                      <span
                        className="pl-3 font-mono-tech text-sm font-bold"
                        style={{ color: ACCENT_TEXT }}
                      >
                        &gt;
                      </span>
                      <input
                        className="w-full bg-transparent px-3 py-3 font-mono-tech text-sm outline-none"
                        style={{ color: TEXT }}
                        type="password"
                        autoComplete="current-password"
                        placeholder="••••••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {error && (
                    <div
                      className="border px-3 py-2 font-mono-tech text-xs"
                      style={{ borderColor: RED, background: RED_SOFT, color: RED }}
                    >
                      [ERR] {error}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowLogin(false)}
                      className="col-span-1 border py-3 font-mono-tech text-xs font-bold uppercase cursor-pointer"
                      style={{ borderColor: LINE, background: SURFACE, color: MUTED }}
                    >
                      ABORTAR
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="col-span-2 py-3 font-mono-tech text-xs font-extrabold tracking-[0.08em] uppercase disabled:opacity-50 cursor-pointer"
                      style={{ background: FLUOR, color: ON_FLUOR, border: `1px solid ${LINE}` }}
                    >
                      {busy ? "AUTENTICANDO..." : "EJECUTAR_ACCESO →"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
