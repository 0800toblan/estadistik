import { useEffect, useId, useRef } from "react";
import { ExternalLink, X } from "lucide-react";
import MateIcon from "./MateIcon";
import {
  FLUOR,
  GOLD,
  GOLD_LINE,
  GOLD_SOFT,
  INK,
  LINE,
  MUTED,
  ON_FLUOR,
  SURFACE,
  TEXT,
  btnGhost,
  btnPrimary,
} from "../lib/constants";
import { DONATION_URL, getDonationCopy } from "../lib/donation";

export default function DonationSplashModal({
  open,
  source = "general",
  onClose,
  onSnooze,
  onSupportClick,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const copy = getDonationCopy(source);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof dialog.showModal !== "function") return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback para navegadores sin soporte de <dialog closedby="any"> (p. ej. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof HTMLDialogElement === "undefined") return undefined;
    if ("closedBy" in HTMLDialogElement.prototype) return undefined;

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (event) => {
      pressedOutside = isOutside(event);
    };
    const onPointerUp = (event) => {
      if (pressedOutside && isOutside(event) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="donation-dialog no-print"
      aria-labelledby={titleId}
      {...{ closedby: "any" }}
      onClose={() => onClose?.()}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "12px 16px",
          borderBottom: `1px solid ${LINE}`,
          background: INK,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <span
            className="font-mono-tech"
            style={{
              padding: "3px 7px",
              background: FLUOR,
              color: ON_FLUOR,
              fontSize: 11,
              fontWeight: 900,
              flexShrink: 0,
            }}
          >
            EST
          </span>
          <span
            className="font-mono-tech"
            style={{
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: "0.1em",
              color: GOLD,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {copy.badge}
          </span>
        </div>

        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Cerrar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 44,
            height: 44,
            flexShrink: 0,
            background: "transparent",
            border: `1px solid ${LINE}`,
            color: MUTED,
            cursor: "pointer",
          }}
        >
          <X size={18} />
        </button>
      </div>

      <div style={{ padding: 20, background: SURFACE }}>
        <h1
          id={titleId}
          className="font-display"
          style={{
            fontSize: 22,
            fontWeight: 900,
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            color: TEXT,
            margin: 0,
          }}
        >
          {copy.title}
        </h1>

        <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.5, color: MUTED }}>
          {copy.subtitle}
        </p>

        <div
          style={{
            marginTop: 14,
            padding: "12px 14px",
            border: `1px solid ${GOLD_LINE}`,
            background: GOLD_SOFT,
            fontSize: 12.5,
            lineHeight: 1.45,
            color: TEXT,
          }}
        >
          Proyecto independiente hecho por y para la comunidad del korfball. Quienes colaboran
          tienen prioridad para proponer mejoras o nuevas funciones.
        </div>

        <a
          href={DONATION_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            onSupportClick?.();
            dialogRef.current?.close();
          }}
          style={{
            ...btnPrimary,
            marginTop: 18,
            minHeight: 46,
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            textDecoration: "none",
            boxSizing: "border-box",
          }}
        >
          <MateIcon size={18} />
          <span>APOYAR EN MONEDITA</span>
          <ExternalLink size={14} aria-hidden="true" />
        </a>

        <div
          style={{
            marginTop: 10,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 8,
          }}
        >
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            style={{
              ...btnGhost,
              minHeight: 44,
              padding: "0 12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            Ahora no
          </button>
          <button
            type="button"
            onClick={() => onSnooze?.()}
            className="font-mono-tech"
            style={{
              minHeight: 44,
              padding: "0 12px",
              border: `1px solid ${LINE}`,
              background: "transparent",
              color: MUTED,
              fontSize: 11,
              fontWeight: 700,
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            No mostrar hoy
          </button>
        </div>
      </div>
    </dialog>
  );
}
