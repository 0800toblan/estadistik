import React from "react";
import { createPortal } from "react-dom";
import { LINE, MODAL_BACKDROP, MUTED, SURFACE, TEXT } from "../lib/constants";

export function EmptyState({ text, action }) {
  return (
    <div
      style={{
        border: `1px dashed ${LINE}`,
        background: SURFACE,
        padding: 28,
        textAlign: "center",
        fontSize: 14,
        color: MUTED,
      }}
    >
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Modal({ children, onClose, wide, disableBackdropClose = false }) {
  const content = (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: MODAL_BACKDROP,
        padding: 16,
        overflowY: "auto",
      }}
      onClick={disableBackdropClose ? undefined : onClose}
    >
      <div
        style={{
          width: "100%",
          maxWidth: wide ? 480 : 400,
          maxHeight: "calc(100dvh - 24px)",
          overflowY: "auto",
          border: `1px solid ${LINE}`,
          background: SURFACE,
          color: TEXT,
          padding: 22,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(content, document.body);
  }
  return content;
}
