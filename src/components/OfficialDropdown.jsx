import { useEffect, useRef, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  ACCENT_TEXT,
  ELEVATED,
  INK,
  LINE,
  MUTED,
  RED,
  SURFACE,
  TEXT,
  inputStyle,
} from "../lib/constants";

/**
 * Menú desplegable personalizado para elegir autoridades guardadas, con botón de
 * eliminar junto a cada nombre (habilitado solo para admin u organizador).
 */
export default function OfficialDropdown({
  value = "",
  options = [],
  onSelect,
  onNewClick,
  onDeleteOption,
  canDelete = false,
  allowNew = true,
  placeholder = "Elegir guardado...",
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState({ openUp: false, maxHeight: 240 });
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (!open && rootRef.current && typeof window !== "undefined") {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const available = openUp ? spaceAbove : spaceBelow;
      setPlacement({
        openUp,
        maxHeight: Math.max(120, Math.min(240, Math.floor(available))),
      });
    }
    setOpen((v) => !v);
  };

  return (
    <div ref={rootRef} style={{ position: "relative", width: "100%" }}>
      <button
        type="button"
        aria-label={ariaLabel || placeholder}
        aria-expanded={open}
        onClick={toggleOpen}
        style={{
          ...inputStyle,
          minHeight: 44,
          fontSize: 16,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          textAlign: "left",
          cursor: "pointer",
          color: value ? TEXT : MUTED,
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {value || placeholder}
        </span>
        <ChevronDown
          size={16}
          color={MUTED}
          style={{
            flexShrink: 0,
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.15s ease",
          }}
        />
      </button>

      {open && (
        <div
          role="listbox"
          style={{
            position: "absolute",
            ...(placement.openUp ? { bottom: "calc(100% + 4px)" } : { top: "calc(100% + 4px)" }),
            left: 0,
            right: 0,
            zIndex: 1350,
            background: SURFACE,
            border: `1px solid ${LINE}`,
            boxShadow: "0 14px 32px rgba(0,0,0,0.45)",
            maxHeight: placement.maxHeight,
            overflowY: "auto",
          }}
        >
          {placeholder && (
            <button
              type="button"
              onClick={() => {
                onSelect?.("");
                setOpen(false);
              }}
              style={{
                width: "100%",
                minHeight: 40,
                padding: "8px 12px",
                textAlign: "left",
                background: "transparent",
                border: "none",
                borderBottom: `1px solid ${LINE}`,
                color: MUTED,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {placeholder}
            </button>
          )}

          {options.map((opt) => {
            const isSelected = value && opt.toLowerCase() === value.trim().toLowerCase();
            return (
              <div
                key={opt}
                style={{
                  display: "flex",
                  alignItems: "center",
                  borderBottom: `1px solid ${LINE}`,
                  background: isSelected ? ELEVATED : "transparent",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect?.(opt);
                    setOpen(false);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 44,
                    padding: "8px 12px",
                    textAlign: "left",
                    background: "transparent",
                    border: "none",
                    color: TEXT,
                    fontSize: 14,
                    fontWeight: isSelected ? 700 : 500,
                    cursor: "pointer",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {opt}
                </button>
                {canDelete && onDeleteOption && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteOption(opt);
                    }}
                    title={`Eliminar ${opt} de guardados`}
                    aria-label={`Eliminar ${opt} de guardados`}
                    style={{
                      minWidth: 44,
                      minHeight: 44,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: INK,
                      border: "none",
                      borderLeft: `1px solid ${LINE}`,
                      color: RED,
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            );
          })}

          {allowNew && onNewClick && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNewClick();
              }}
              style={{
                width: "100%",
                minHeight: 44,
                padding: "8px 12px",
                display: "flex",
                alignItems: "center",
                gap: 6,
                background: INK,
                border: "none",
                color: ACCENT_TEXT,
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Plus size={14} /> Cargar nuevo...
            </button>
          )}
        </div>
      )}
    </div>
  );
}
