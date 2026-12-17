import { useCallback, useEffect, useRef, useState } from "react";
import { QrCode, X, Copy, Check, Trash2, RefreshCw } from "lucide-react";
import { supabase } from "../lib/supabase";
import { generarMatrizQR } from "../lib/qrCode";
import {
  QR_LOGIN_MODES,
  QR_SCOPES,
  buildQrMatchUrl,
  generateRandomQrToken,
  isLocalhostOrigin,
  resolveQrBaseOrigin,
  sha256Hex,
} from "../lib/qrMatchAccess";
import {
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  DANGER_BG,
  ELEVATED,
  FLUOR,
  INK,
  LINE,
  MODAL_BACKDROP,
  MUTED,
  ON_FLUOR,
  RED,
  SURFACE,
  TEXT,
} from "../lib/constants";

function QrCanvas({ value, size = 180 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    try {
      const qr = generarMatrizQR(value);
      const modules = qr?.modules;
      const count = qr?.size || modules?.length || 0;
      if (!modules || !count) return;
      const ctx = canvas.getContext("2d");
      const quiet = 2;
      const total = count + quiet * 2;
      const scale = Math.max(2, Math.floor(size / total));
      const px = total * scale;
      canvas.width = px;
      canvas.height = px;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = "#000000";
      for (let r = 0; r < count; r += 1) {
        for (let c = 0; c < count; c += 1) {
          if (modules[r][c]) {
            ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
          }
        }
      }
    } catch (err) {
      console.error("QrCanvas:", err);
    }
  }, [value, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        display: "block",
        width: size,
        height: size,
        background: "#FFFFFF",
        padding: 6,
        border: `1px solid ${LINE}`,
      }}
    />
  );
}

export default function MatchQrModal({
  open,
  onClose,
  matchId,
  matchTitle,
  localName,
  visitanteName,
  userId,
  setToast,
}) {
  const [selectedMode, setSelectedMode] = useState("2");
  const [generatedQrs, setGeneratedQrs] = useState([]);
  const [activeTokens, setActiveTokens] = useState([]);
  const [loading, setLoading] = useState(false);
  const [copiedScope, setCopiedScope] = useState("");
  const runningOnLocalhost =
    typeof window !== "undefined" && isLocalhostOrigin(window.location.origin);
  const [detectedLanOrigin, setDetectedLanOrigin] = useState(
    import.meta.env.VITE_DEV_LAN_ORIGIN || "",
  );
  const [baseOrigin, setBaseOrigin] = useState(() => {
    if (typeof window === "undefined") return "";
    return resolveQrBaseOrigin(
      window.location.origin,
      import.meta.env.VITE_DEV_LAN_ORIGIN || "",
      "",
    );
  });

  useEffect(() => {
    if (!open || !runningOnLocalhost) return;
    let cancelled = false;
    fetch("/__lan-origin", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.origin) return;
        setDetectedLanOrigin(data.origin);
        setBaseOrigin(data.origin);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, runningOnLocalhost]);

  const handleBaseOriginChange = (val) => {
    setBaseOrigin(val);
  };

  const loadActiveTokens = useCallback(async () => {
    if (!open || !matchId || !supabase) return;
    const { data, error } = await supabase
      .from("match_access_tokens")
      .select("id, scope, mode, label, expires_at, created_at")
      .eq("match_id", matchId)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      setActiveTokens(data);
    }
  }, [open, matchId]);

  useEffect(() => {
    loadActiveTokens();
  }, [loadActiveTokens]);

  if (!open) return null;

  const modeCfg = QR_LOGIN_MODES.find((m) => m.mode === selectedMode) || QR_LOGIN_MODES[0];

  const handleGenerate = async () => {
    if (!supabase || !matchId) return;
    setLoading(true);
    try {
      // Revocar tokens previos activos del partido para evitar mezclar modos
      await supabase
        .from("match_access_tokens")
        .update({ revoked_at: new Date().toISOString() })
        .eq("match_id", matchId)
        .is("revoked_at", null);

      const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
      const rowsToInsert = [];
      const localCards = [];

      for (const slot of modeCfg.slots) {
        const rawToken = generateRandomQrToken();
        const tokenHash = await sha256Hex(rawToken);
        const slotLabel =
          slot.scope === "local"
            ? `Planillero ${localName || "Local"}`
            : slot.scope === "visitante"
              ? `Planillero ${visitanteName || "Visitante"}`
              : slot.label;

        rowsToInsert.push({
          match_id: matchId,
          token_hash: tokenHash,
          scope: slot.scope,
          mode: modeCfg.mode,
          label: slotLabel,
          expires_at: expiresAt,
          created_by: userId || null,
        });

        localCards.push({
          scope: slot.scope,
          label: slotLabel,
          token: rawToken,
        });
      }

      const { error } = await supabase.from("match_access_tokens").insert(rowsToInsert);
      if (error) throw error;

      setGeneratedQrs(localCards);
      setToast?.(
        `QRs generados (${modeCfg.slots.length} acceso${modeCfg.slots.length > 1 ? "s" : ""}).`,
      );
      await loadActiveTokens();
    } catch (err) {
      setToast?.(err?.message || "No se pudieron generar los QRs.");
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeAll = async () => {
    if (!supabase || !matchId) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("match_access_tokens")
        .update({ revoked_at: new Date().toISOString() })
        .eq("match_id", matchId)
        .is("revoked_at", null);
      if (error) throw error;
      setGeneratedQrs([]);
      setActiveTokens([]);
      setToast?.("Todos los accesos QR del partido fueron revocados.");
    } catch (err) {
      setToast?.(err?.message || "No se pudieron revocar los QRs.");
    } finally {
      setLoading(false);
    }
  };

  const copyUrl = async (scope, url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedScope(scope);
      setTimeout(() => setCopiedScope(""), 2000);
    } catch {
      setToast?.("No se pudo copiar al portapapeles.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center"
      style={{ background: MODAL_BACKDROP }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Accesos QR de mesa"
        className="w-full max-w-3xl border shadow-2xl"
        style={{
          background: INK,
          borderColor: LINE,
          color: TEXT,
          maxHeight: "92dvh",
          overflowY: "auto",
          padding: 18,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            borderBottom: `1px solid ${LINE}`,
            paddingBottom: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <QrCode size={18} style={{ color: ACCENT_TEXT, flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div
                className="font-mono-tech"
                style={{ fontSize: 12, fontWeight: 800, color: ACCENT_TEXT }}
              >
                ACCESOS QR DE PLANILLA
              </div>
              <div
                style={{ fontSize: 12, color: MUTED, overflow: "hidden", textOverflow: "ellipsis" }}
              >
                {matchTitle || "Partido"} · Vigencia 12 h sin login manual
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 44,
              height: 44,
              background: "transparent",
              border: `1px solid ${LINE}`,
              color: MUTED,
              cursor: "pointer",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Selector de modalidad (1, 2 o 3 logins) */}
        <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
          {QR_LOGIN_MODES.map((m) => {
            const active = selectedMode === m.mode;
            return (
              <button
                key={m.mode}
                type="button"
                onClick={() => setSelectedMode(m.mode)}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  minHeight: 44,
                  border: `1px solid ${active ? ACCENT_LINE : LINE}`,
                  background: active ? ACCENT_SOFT : SURFACE,
                  color: TEXT,
                  cursor: "pointer",
                }}
              >
                <div
                  className="font-mono-tech"
                  style={{ fontSize: 11, fontWeight: 800, color: active ? ACCENT_TEXT : TEXT }}
                >
                  {m.title}
                </div>
                <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>{m.subtitle}</div>
              </button>
            );
          })}
        </div>

        {runningOnLocalhost && (
          <div
            style={{
              marginBottom: 14,
              padding: "10px 12px",
              background: SURFACE,
              border: `1px solid ${LINE}`,
            }}
          >
            <label
              htmlFor="qr-lan-origin"
              className="font-mono-tech"
              style={{
                display: "block",
                fontSize: 10,
                fontWeight: 800,
                color: ACCENT_TEXT,
                marginBottom: 6,
              }}
            >
              IP / URL PARA ESCANEAR EN EL MISMO WI-FI
            </label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <input
                id="qr-lan-origin"
                type="url"
                value={baseOrigin}
                onChange={(e) => handleBaseOriginChange(e.target.value)}
                placeholder="http://192.168.1.X:5174"
                className="font-mono-tech"
                style={{
                  flex: "1 1 220px",
                  minHeight: 44,
                  padding: "8px 10px",
                  background: INK,
                  color: TEXT,
                  border: `1px solid ${LINE}`,
                  fontSize: 16,
                }}
              />
              {detectedLanOrigin && baseOrigin !== detectedLanOrigin && (
                <button
                  type="button"
                  onClick={() => setBaseOrigin(detectedLanOrigin)}
                  className="font-mono-tech"
                  style={{
                    minHeight: 44,
                    padding: "0 12px",
                    background: ELEVATED,
                    color: ACCENT_TEXT,
                    border: `1px solid ${ACCENT_LINE}`,
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  USAR IP ACTUAL
                </button>
              )}
            </div>
          </div>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="font-mono-tech"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              minHeight: 44,
              padding: "0 16px",
              background: FLUOR,
              color: ON_FLUOR,
              border: `1px solid ${ACCENT_LINE}`,
              fontSize: 12,
              fontWeight: 800,
              cursor: loading ? "wait" : "pointer",
            }}
          >
            <RefreshCw size={15} />
            <span>{generatedQrs.length > 0 ? "REGENERAR QRs" : "GENERAR QRs"}</span>
          </button>

          {activeTokens.length > 0 && (
            <button
              type="button"
              disabled={loading}
              onClick={handleRevokeAll}
              className="font-mono-tech"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                minHeight: 44,
                padding: "0 14px",
                background: DANGER_BG,
                color: RED,
                border: `1px solid ${RED}`,
                fontSize: 11,
                fontWeight: 800,
                cursor: loading ? "wait" : "pointer",
              }}
            >
              <Trash2 size={14} />
              <span>REVOCAR ACTIVOS ({activeTokens.length})</span>
            </button>
          )}
        </div>

        {generatedQrs.length > 0 ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 12,
            }}
          >
            {generatedQrs.map((card) => {
              const info = QR_SCOPES[card.scope];
              const isCopied = copiedScope === card.scope;
              const cardUrl = buildQrMatchUrl(
                baseOrigin || window.location.origin,
                matchId,
                card.token,
              );
              return (
                <div
                  key={card.scope}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 10,
                    padding: 14,
                    background: SURFACE,
                    border: `1px solid ${LINE}`,
                  }}
                >
                  <span
                    className="font-mono-tech"
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      padding: "3px 8px",
                      background: ACCENT_SOFT,
                      color: ACCENT_TEXT,
                      border: `1px solid ${ACCENT_LINE}`,
                    }}
                  >
                    {info?.badge || card.scope.toUpperCase()}
                  </span>
                  <div
                    className="font-display"
                    style={{ fontSize: 14, fontWeight: 800, textAlign: "center" }}
                  >
                    {card.label}
                  </div>
                  <QrCanvas value={cardUrl} size={172} />
                  <div style={{ fontSize: 11, color: MUTED, textAlign: "center" }}>
                    {info?.description}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyUrl(card.scope, cardUrl)}
                    className="font-mono-tech"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      width: "100%",
                      minHeight: 44,
                      background: ELEVATED,
                      color: isCopied ? ACCENT_TEXT : TEXT,
                      border: `1px solid ${isCopied ? ACCENT_LINE : LINE}`,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {isCopied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{isCopied ? "LINK COPIADO" : "COPIAR LINK"}</span>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            className="font-mono-tech"
            style={{
              padding: 14,
              background: SURFACE,
              border: `1px solid ${LINE}`,
              fontSize: 11,
              color: MUTED,
            }}
          >
            {activeTokens.length > 0
              ? `Hay ${activeTokens.length} acceso(s) QR activos para este partido (modalidad ${activeTokens[0]?.mode || "1"} login). Podés regenerar para obtener nuevos códigos o revocarlos.`
              : "Elegí la modalidad (1, 2 o 3 logins) y tocá GENERAR QRs para que cada planillero o cronometrista escanee desde su celular."}
          </div>
        )}
      </div>
    </div>
  );
}
