import React, { useEffect, useRef } from "react";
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
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof dialog.showModal !== "function") return undefined;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const content = (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      onCancel={(e) => {
        if (disableBackdropClose) {
          e.preventDefault();
        } else {
          onClose?.();
        }
      }}
      onClick={(e) => {
        if (!disableBackdropClose && e.target === dialogRef.current) {
          onClose?.();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        margin: 0,
        width: "100vw",
        maxWidth: "100vw",
        height: "100dvh",
        maxHeight: "100dvh",
        border: "none",
        padding: 16,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: MODAL_BACKDROP,
        overflowY: "auto",
      }}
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
    </dialog>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(content, document.body);
  }
  return content;
}
