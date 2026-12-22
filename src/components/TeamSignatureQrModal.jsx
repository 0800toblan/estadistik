import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, QrCode, RefreshCw, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { generarMatrizQR } from "../lib/qrCode";
import {
  buildPlanillasQrUrl,
  generateRandomQrToken,
  isLocalhostOrigin,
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

export default function TeamSignatureQrModal({
  open,
  onClose,
  matchId,
  localName,
  visitanteName,
  userId,
  setToast,
}) {
  const [generatedQrs, setGeneratedQrs] = useState([]);
  const [activeTokens, setActiveTokens] = useState([]);
  const [loading, setLoading] = useState(false);
  const generatingRef = useRef(false);
  const [copiedScope, setCopiedScope] = useState("");
  const runningOnLocalhost =
    typeof window !== "undefined" && isLocalhostOrigin(window.location.origin);
  const [detectedLanOrigin, setDetectedLanOrigin] = useState(
    import.meta.env.VITE_DEV_LAN_ORIGIN || "",
  );

  useEffect(() => {
    if (!open || !runningOnLocalhost) return;
    let cancelled = false;
    fetch("/__lan-origin", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.origin) return;
        setDetectedLanOrigin(data.origin);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, runningOnLocalhost]);

  const loadActiveTokens = useCallback(async () => {
    if (!matchId) return;
    const { data, error } = await supabase
      .from("match_access_tokens")
      .select("id, scope, mode, label, expires_at, created_at")
      .eq("match_id", matchId)
      .in("scope", ["firmas_local", "firmas_visitante"])
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });
    if (!error) {
      const nextTokens = data || [];
      setActiveTokens(nextTokens);
      if (!generatingRef.current) {
        const activeScopes = new Set(nextTokens.map((tk) => tk.scope));
        setGeneratedQrs((prev) => prev.filter((q) => activeScopes.has(q.scope)));
      }
    }
  }, [matchId]);

  useEffect(() => {
    if (!open || !matchId) {
      setGeneratedQrs([]);
      return undefined;
    }
    loadActiveTokens();
    const channel = supabase
      .channel(`team-sig-qr-${matchId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "match_access_tokens",
          filter: `match_id=eq.${matchId}`,
        },
        () => {
          loadActiveTokens();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [open, matchId, loadActiveTokens]);

  if (!open) return null;

  const teamSlots = [
    { scope: "firmas_local", label: `Firmas Local · ${localName}` },
    { scope: "firmas_visitante", label: `Firmas Visitante · ${visitanteName}` },
  ];

  const handleGenerate = async () => {
    if (!matchId || loading) return;
    generatingRef.current = true;
    setLoading(true);
    try {
      const expiresAt = "2099-12-31T23:59:59.000Z";
      await supabase
        .from("match_access_tokens")
        .update({ revoked_at: new Date().toISOString() })
        .eq("match_id", matchId)
        .in("scope", ["firmas_local", "firmas_visitante"])
        .is("revoked_at", null);

      const created = [];
      for (const slot of teamSlots) {
        const rawToken = generateRandomQrToken();
        const tokenHash = await sha256Hex(rawToken);
        const { data, error } = await supabase
          .from("match_access_tokens")
          .insert({
            match_id: matchId,
            token_hash: tokenHash,
            scope: slot.scope,
            mode: "firmas",
            label: slot.label,
            expires_at: expiresAt,
            created_by: userId || null,
          })
          .select("id, scope, label, expires_at")
          .single();
        if (error) throw error;
        created.push({
          ...data,
          rawToken,
          url: buildPlanillasQrUrl(
            matchId,
            rawToken,
            detectedLanOrigin,
            import.meta.env.VITE_PLANILLAS_URL,
          ),
        });
      }

      setGeneratedQrs(created);
      await loadActiveTokens();
      setToast?.("QRs de firmas generados (vigentes hasta darlos de baja manualmente).");
    } catch (err) {
      console.error("TeamSignatureQrModal generate:", err);
      setToast?.(`No se pudieron generar los QRs: ${err.message || err}`);
    } finally {
      generatingRef.current = false;
      setLoading(false);
    }
  };

  const handleRevokeScope = async (scope) => {
    if (!matchId || loading) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("match_access_tokens")
        .update({ revoked_at: new Date().toISOString() })
        .eq("match_id", matchId)
        .eq("scope", scope)
        .is("revoked_at", null);
      if (error) throw error;
      setGeneratedQrs((prev) => prev.filter((q) => q.scope !== scope));
      await loadActiveTokens();
      setToast?.("QR dado de baja.");
    } catch (err) {
      setToast?.(`No se pudo dar de baja el QR: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeAll = async () => {
    if (!matchId || loading) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("match_access_tokens")
        .update({ revoked_at: new Date().toISOString() })
        .eq("match_id", matchId)
        .in("scope", ["firmas_local", "firmas_visitante"])
        .is("revoked_at", null);
      if (error) throw error;
      setGeneratedQrs([]);
      await loadActiveTokens();
      setToast?.("QRs de firmas por equipo revocados.");
    } catch (err) {
      setToast?.(`No se pudieron revocar los QRs: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (qrItem) => {
    try {
      await navigator.clipboard.writeText(qrItem.url);
      setCopiedScope(qrItem.scope);
      setTimeout(() => setCopiedScope(""), 2000);
    } catch {
      setToast?.("No se pudo copiar el enlace.");
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 70,
        background: MODAL_BACKDROP,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 720,
          maxHeight: "90dvh",
          overflowY: "auto",
          background: SURFACE,
          border: `1px solid ${LINE}`,
          color: TEXT,
          padding: 20,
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
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <QrCode size={18} style={{ color: ACCENT_TEXT }} />
            <div>
              <div
                className="font-mono-tech"
                style={{ fontSize: 12, fontWeight: 800, color: ACCENT_TEXT }}
              >
                QR DE FIRMAS POR EQUIPO
              </div>
              <div style={{ fontSize: 12, color: MUTED }}>
                {localName} vs {visitanteName}
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar modal QR de firmas"
            onClick={onClose}
            style={{
              minHeight: 44,
              minWidth: 44,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              border: `1px solid ${LINE}`,
              color: TEXT,
              cursor: "pointer",
            }}
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: 13, color: MUTED, margin: "0 0 14px", lineHeight: 1.5 }}>
          Cada equipo escanea su QR y accede directamente a{" "}
          <strong style={{ color: TEXT }}>korfball-planillas</strong> para cargar o modificar{" "}
          <strong style={{ color: TEXT }}>únicamente las firmas de sus propios jugadores</strong>{" "}
          (sin acceso a autoridades ni al equipo rival). Permanece activo hasta que lo des de baja
          manualmente.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="font-mono-tech"
            style={{
              minHeight: 44,
              padding: "0 16px",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: FLUOR,
              color: ON_FLUOR,
              border: "none",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>
              {generatedQrs.length > 0 ? "REGENERAR QRs DE FIRMAS" : "GENERAR QRs DE FIRMAS"}
            </span>
          </button>

          {activeTokens.length > 0 && (
            <button
              type="button"
              onClick={handleRevokeAll}
              disabled={loading}
              className="font-mono-tech"
              style={{
                minHeight: 44,
                padding: "0 14px",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: DANGER_BG,
                color: RED,
                border: `1px solid ${RED}`,
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              <Trash2 size={14} />
              <span>DAR DE BAJA TODOS ({activeTokens.length})</span>
            </button>
          )}
        </div>

        {activeTokens.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {activeTokens.map((tk) => (
              <div
                key={tk.id}
                className="font-mono-tech"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "4px 8px",
                  background: INK,
                  border: `1px solid ${LINE}`,
                  fontSize: 11,
                }}
              >
                <span style={{ color: TEXT }}>{tk.label || tk.scope}</span>
                <button
                  type="button"
                  onClick={() => handleRevokeScope(tk.scope)}
                  disabled={loading}
                  style={{
                    minHeight: 32,
                    padding: "0 8px",
                    background: DANGER_BG,
                    color: RED,
                    border: `1px solid ${RED}`,
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  DAR DE BAJA
                </button>
              </div>
            ))}
          </div>
        )}

        {generatedQrs.length > 0 ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 14,
            }}
          >
            {generatedQrs.map((item) => (
              <div
                key={item.scope}
                style={{
                  background: INK,
                  border: `1px solid ${ACCENT_LINE}`,
                  padding: 14,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span
                  className="font-mono-tech"
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: ACCENT_TEXT,
                    background: ACCENT_SOFT,
                    padding: "3px 8px",
                    textAlign: "center",
                  }}
                >
                  {item.label}
                </span>
                <QrCanvas value={item.url} size={180} />
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  className="font-mono-tech"
                  style={{
                    minHeight: 44,
                    width: "100%",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    background: ELEVATED,
                    color: TEXT,
                    border: `1px solid ${LINE}`,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {copiedScope === item.scope ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedScope === item.scope ? "ENLACE COPIADO" : "COPIAR ENLACE"}</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              background: INK,
              border: `1px dashed ${LINE}`,
              padding: 16,
              fontSize: 12,
              color: MUTED,
            }}
          >
            {activeTokens.length > 0
              ? `Hay ${activeTokens.length} QR(s) de firmas activos para este partido. Tocá "REGENERAR QRs DE FIRMAS" para emitir nuevos códigos visibles y reemplazar los anteriores.`
              : "Todavía no generaste QRs de firmas para este partido."}
          </div>
        )}
      </div>
    </div>
  );
}
