import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, Eraser, PenTool, RotateCcw, ShieldCheck, X } from "lucide-react";
import {
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  DANGER_BG,
  ELEVATED,
  FLUOR,
  GOLD,
  GOLD_SOFT,
  INK,
  LINE,
  MODAL_BACKDROP,
  MUTED,
  ON_FLUOR,
  RED,
  SURFACE,
  TEXT,
  btnGhost,
  btnPrimary,
} from "../lib/constants";
import {
  OFFICIAL_SIGNATURE_ROLES,
  areOfficialSignaturesComplete,
  sortOfficialSignatureRows,
} from "../lib/officialsCatalog";
import { parsePlanilleros } from "../lib/planilleros";
import { supabase } from "../lib/supabase";

// La firma digital debe tener alto contraste para imprimirse en la planilla A4 sobre fondo blanco
const CANVAS_PAPER = "#FFFFFF";
const CANVAS_INK = "#111827";

function roleLabel(rol, teamAName, teamBName, hasMultiplePlanilleros = false) {
  if (rol === "entrenador_a") return `DT ${teamAName || "Local"}`;
  if (rol === "entrenador_b") return `DT ${teamBName || "Visitante"}`;
  if (rol === "arbitro_1") return "Árbitro Principal";
  if (rol === "arbitro_2") return "Árbitro Asistente";
  if (rol === "planillero") {
    return hasMultiplePlanilleros ? "Responsable de mesa de control" : "Planillero";
  }
  return rol;
}

export default function OfficialSignaturesModal({
  match,
  teamAName,
  teamBName,
  mandatory = false,
  onBackToSetup,
  onExitMatch,
  onSignaturesChange,
  onClose,
}) {
  const hasMultiplePlanilleros = parsePlanilleros(match?.planillero_nombre || "").length > 1;
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [signingRow, setSigningRow] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const onSignaturesChangeRef = useRef(onSignaturesChange);
  onSignaturesChangeRef.current = onSignaturesChange;

  const cargarFirmas = useCallback(async () => {
    if (!match?.id) return;
    setError("");
    const { data, error: err } = await supabase
      .from("match_signatures")
      .select("id, rol, nombre_firmante, firma_data_url, firmado_en, habilitado_re_firma")
      .eq("partido_id", match.id)
      .in("rol", OFFICIAL_SIGNATURE_ROLES);
    if (err) {
      setError(err.message || "No se pudieron cargar las firmas de autoridades.");
      setLoading(false);
      return;
    }
    const ordered = sortOfficialSignatureRows(data || []);
    setRows(ordered);
    onSignaturesChangeRef.current?.(ordered);
    setLoading(false);
  }, [match?.id]);

  useEffect(() => {
    cargarFirmas();
  }, [cargarFirmas]);

  const handleSaveSignature = async (dataUrl) => {
    if (!signingRow || saving) return;
    setSaving(true);
    setError("");
    try {
      const nowIso = new Date().toISOString();
      const { data: updated, error: updErr } = await supabase
        .from("match_signatures")
        .update({
          firma_data_url: dataUrl,
          firmado_en: nowIso,
          habilitado_re_firma: false,
          updated_at: nowIso,
        })
        .eq("id", signingRow.id)
        .select("id, rol, nombre_firmante, firma_data_url, firmado_en, habilitado_re_firma")
        .single();
      if (updErr) throw updErr;
      setSigningRow(null);
      setRows((prev) => {
        const next = sortOfficialSignatureRows(
          prev.map((r) => (r.id === updated.id ? updated : r)),
        );
        onSignaturesChangeRef.current?.(next);
        return next;
      });
    } catch (err) {
      setError(err?.message || "No se pudo guardar la firma.");
    } finally {
      setSaving(false);
    }
  };

  const signedCount = rows.filter(
    (r) => Boolean(r.firma_data_url) && !r.habilitado_re_firma,
  ).length;
  const allComplete = areOfficialSignaturesComplete(rows);
  const canContinue = !loading && (!mandatory || allComplete);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1250,
        background: MODAL_BACKDROP,
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
        overflowY: "auto",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 680,
          maxHeight: "94vh",
          overflowY: "auto",
          background: SURFACE,
          border: `1px solid ${LINE}`,
          padding: 20,
          color: TEXT,
          boxShadow: "0 24px 64px rgba(0,0,0,0.65)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            borderBottom: `1px solid ${LINE}`,
            paddingBottom: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <div
              className="font-mono-tech"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.08em",
                color: ACCENT_TEXT,
                marginBottom: 4,
              }}
            >
              <ShieldCheck size={14} /> PASO 2 DE 2 · FIRMAS OBLIGATORIAS ({signedCount}/
              {rows.length})
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>
              {teamAName} vs {teamBName}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: MUTED }}>
              Árbitros, entrenadores y planillero deben firmar antes de continuar. Los jugadores
              firman luego en la app de firmas.
            </p>
          </div>
          {(!mandatory || allComplete) && (
            <button
              type="button"
              onClick={onClose}
              style={{ ...btnGhost, minHeight: 44, minWidth: 44, padding: "6px 10px" }}
              aria-label="Cerrar"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {error && (
          <p
            style={{
              margin: "0 0 12px",
              padding: "8px 10px",
              background: DANGER_BG,
              border: `1px solid ${RED}`,
              color: RED,
              fontSize: 12,
            }}
          >
            {error}
          </p>
        )}

        {signingRow ? (
          <InlineSignaturePad
            title={`${roleLabel(signingRow.rol, teamAName, teamBName, hasMultiplePlanilleros)} · ${signingRow.nombre_firmante}`}
            saving={saving}
            onCancel={() => setSigningRow(null)}
            onConfirm={handleSaveSignature}
          />
        ) : loading && rows.length === 0 ? (
          <p className="font-mono-tech" style={{ fontSize: 12, color: MUTED, padding: "20px 0" }}>
            Cargando firmas...
          </p>
        ) : rows.length === 0 ? (
          <p className="font-mono-tech" style={{ fontSize: 12, color: MUTED, padding: "20px 0" }}>
            No hay autoridades cargadas todavía para este partido.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
            {rows.map((row) => {
              const firmado = Boolean(row.firma_data_url) && !row.habilitado_re_firma;
              return (
                <div
                  key={row.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                    padding: "10px 12px",
                    border: `1px solid ${firmado ? ACCENT_LINE : LINE}`,
                    background: firmado ? ACCENT_SOFT : ELEVATED,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      className="font-mono-tech"
                      style={{ fontSize: 10, fontWeight: 800, color: MUTED }}
                    >
                      {roleLabel(
                        row.rol,
                        teamAName,
                        teamBName,
                        hasMultiplePlanilleros,
                      ).toUpperCase()}
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: TEXT }}>
                      {row.nombre_firmante}
                    </div>
                    <div
                      className="font-mono-tech"
                      style={{
                        marginTop: 2,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 10,
                        fontWeight: 700,
                        color: firmado ? ACCENT_TEXT : GOLD,
                      }}
                    >
                      {firmado ? (
                        <>
                          <CheckCircle2 size={12} /> FIRMADO
                        </>
                      ) : row.habilitado_re_firma ? (
                        <>
                          <RotateCcw size={12} /> RE-FIRMA HABILITADA
                        </>
                      ) : (
                        "PENDIENTE DE FIRMA"
                      )}
                    </div>
                  </div>

                  {firmado && row.firma_data_url && (
                    <img
                      src={row.firma_data_url}
                      alt={`Firma ${row.nombre_firmante}`}
                      style={{
                        height: 40,
                        width: 110,
                        objectFit: "contain",
                        background: CANVAS_PAPER,
                        border: `1px solid ${LINE}`,
                        padding: 2,
                      }}
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => setSigningRow(row)}
                    style={{
                      ...(firmado ? btnGhost : btnPrimary),
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      minHeight: 44,
                      padding: "8px 14px",
                      fontSize: 11,
                    }}
                  >
                    <PenTool size={13} />
                    {firmado ? "Re-firmar" : "Firmar"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {!signingRow && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {onBackToSetup && (
                <button
                  type="button"
                  onClick={onBackToSetup}
                  style={{ ...btnGhost, minHeight: 44, fontSize: 12 }}
                >
                  Editar datos previos
                </button>
              )}
              {mandatory && !allComplete && onExitMatch && (
                <button
                  type="button"
                  onClick={onExitMatch}
                  style={{ ...btnGhost, minHeight: 44, fontSize: 12 }}
                >
                  Volver a partidos
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={!canContinue}
              onClick={onClose}
              style={{
                ...btnPrimary,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                minHeight: 44,
                padding: "10px 18px",
                background: canContinue ? FLUOR : ELEVATED,
                color: canContinue ? ON_FLUOR : MUTED,
                cursor: canContinue ? "pointer" : "not-allowed",
              }}
            >
              <Check size={15} />
              <span>
                {canContinue
                  ? "Confirmar y entrar al partido"
                  : `Faltan ${Math.max(1, rows.length - signedCount)} firma(s)`}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function InlineSignaturePad({ title, saving, onCancel, onConfirm }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture?.(e.pointerId);
    const ctx = canvas.getContext("2d");
    const pt = getPoint(e);
    ctx.strokeStyle = CANVAS_INK;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    drawingRef.current = true;
    setHasStroke(true);
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const limpiar = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const confirmar = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStroke) return;
    onConfirm(canvas.toDataURL("image/png"));
  };

  return (
    <div style={{ border: `1px solid ${LINE}`, background: INK, padding: 14 }}>
      <div
        className="font-mono-tech"
        style={{ fontSize: 12, fontWeight: 800, color: ACCENT_TEXT, marginBottom: 8 }}
      >
        FIRMAR: {title}
      </div>
      <div
        style={{
          background: CANVAS_PAPER,
          border: `1px solid ${LINE}`,
          marginBottom: 12,
        }}
      >
        <canvas
          ref={canvasRef}
          width={620}
          height={220}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            width: "100%",
            height: 200,
            display: "block",
            touchAction: "none",
            cursor: "crosshair",
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={onCancel}
            style={{ ...btnGhost, minHeight: 44 }}
            disabled={saving}
          >
            Volver
          </button>
          <button
            type="button"
            onClick={limpiar}
            disabled={saving}
            style={{
              ...btnGhost,
              minHeight: 44,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Eraser size={14} /> Limpiar
          </button>
        </div>
        <button
          type="button"
          onClick={confirmar}
          disabled={!hasStroke || saving}
          style={{
            ...btnPrimary,
            minHeight: 44,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            background: hasStroke ? FLUOR : GOLD_SOFT,
            color: hasStroke ? ON_FLUOR : GOLD,
            opacity: saving ? 0.6 : 1,
          }}
        >
          <Check size={15} />
          <span>{saving ? "Guardando..." : "Guardar firma"}</span>
        </button>
      </div>
    </div>
  );
}
