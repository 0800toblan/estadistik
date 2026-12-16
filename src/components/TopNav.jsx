import { useState, useEffect, useRef } from "react";
import {
  Home,
  ListChecks,
  Users,
  BarChart3,
  Trophy,
  GitBranch,
  Shield,
  KeyRound,
  LogIn,
  Loader2,
  Check,
  CloudOff,
  LogOut,
  Menu as MenuIcon,
  X,
  FileText,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";
import {
  INK,
  SURFACE,
  ELEVATED,
  LINE,
  FLUOR,
  ON_FLUOR,
  ACCENT_TEXT,
  ACCENT_SOFT,
  ACCENT_LINE,
  MUTED,
  RED,
  TEXT,
} from "../lib/constants";

export default function TopNav({
  view,
  setView,
  saveState,
  db,
  liga,
  setLigaId,
  canEdit,
  isAdmin,
  isLigaOrganizer,
  userEmail,
  onLogin,
  onLogout,
  onOpenPrivacy,
  theme = "dark",
  onToggleTheme,
}) {
  const items = [
    { name: "home", label: "Inicio", icon: Home },
    { name: "matches", label: "Partidos", icon: ListChecks },
    { name: "teams", label: "Equipos", icon: Users },
    { name: "stats", label: "Estadísticas", icon: BarChart3 },
    { name: "flyers", label: "Flyers", icon: Sparkles },
    { name: "standings", label: "Posiciones", icon: Trophy },
    { name: "tournament", label: "Copa", icon: GitBranch },
    { name: "leagues", label: "Ligas", icon: Shield },
    { name: "users", label: "Usuarios", icon: KeyRound },
  ];
  const visible = items.filter((it) => {
    if (it.name === "new" || it.name === "flyers") return canEdit;
    if (it.name === "users") return isAdmin;
    return true;
  });
  const titles = {
    home: "INICIO",
    new: "NUEVO PARTIDO",
    matches: "PARTIDOS",
    match: "EN VIVO",
    teams: "EQUIPOS",
    stats: "ESTADÍSTICAS",
    flyers: "FLYERS",
    standings: "POSICIONES",
    leagues: "LIGAS",
    users: "USUARIOS",
    fixture: "FIXTURE",
    tournament: "COPA",
  };
  const pageTitle = titles[view.name] || "ESTADISTIK";

  const rolEtiqueta = isAdmin ? "ADMIN" : isLigaOrganizer ? "ORGANIZADOR" : "PLANILLERO";
  const rolDestacado = isAdmin || isLigaOrganizer;

  const st =
    saveState === "error"
      ? "error"
      : saveState === "saved"
        ? "saved"
        : saveState === "pending"
          ? "pending"
          : "idle";
  const authIcon = (size) => {
    if (!canEdit) return <LogIn size={size} />;
    if (st === "pending") return <Loader2 size={size} className="animate-spin" />;
    if (st === "saved") return <Check size={size} />;
    if (st === "error") return <CloudOff size={size} />;
    return <LogOut size={size} />;
  };
  const authLabel = !canEdit
    ? "ORGANIZADORES"
    : st === "pending"
      ? "GUARDANDO..."
      : st === "saved"
        ? "SYNC_OK"
        : st === "error"
          ? "ERR_SYNC"
          : "SALIR";
  const authColor =
    st === "error" ? RED : st === "saved" ? ACCENT_TEXT : canEdit ? ACCENT_TEXT : MUTED;
  const isLight = theme === "light";
  const themeLabel = isLight ? "Cambiar a tema oscuro" : "Cambiar a tema claro";
  const authClick = canEdit
    ? () => {
        if (st === "pending") return;
        if (
          st === "error" &&
          !window.confirm("Hay cambios sin guardar. Si salís ahora se pierden. ¿Salir igual?")
        )
          return;
        onLogout();
      }
    : onLogin;

  const [menuOpen, setMenuOpen] = useState(false);
  const touchY = useRef(0);
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1160) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  const go = (name) => {
    setView({ name });
    setMenuOpen(false);
  };
  const menuAuthClick = () => {
    setMenuOpen(false);
    authClick();
  };
  const iconBtn = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: 44,
    width: 44,
    flexShrink: 0,
    background: "transparent",
    border: "none",
    color: TEXT,
    cursor: "pointer",
  };

  return (
    <>
      <header
        className="topbar-desktop"
        style={{
          background: SURFACE,
          borderBottom: `1px solid ${LINE}`,
          position: "sticky",
          top: 0,
          zIndex: 40,
        }}
      >
        <div
          style={{
            maxWidth: 1440,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "10px clamp(20px, 3vw, 48px)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setView({ name: "home" })}
              aria-label="Ir al inicio"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexShrink: 0,
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: 0,
              }}
            >
              <span
                className="font-mono-tech"
                style={{
                  display: "flex",
                  height: 34,
                  padding: "0 10px",
                  alignItems: "center",
                  justifyContent: "center",
                  background: FLUOR,
                  color: ON_FLUOR,
                  fontWeight: 900,
                  fontSize: 12,
                }}
              >
                EST
              </span>
            </button>
            <select
              value={liga?.id || ""}
              onChange={(e) => {
                setLigaId(e.target.value);
                setView({ name: "home" });
              }}
              className="font-mono-tech"
              style={{
                flexShrink: 0,
                border: `1px solid ${LINE}`,
                background: INK,
                color: TEXT,
                padding: "7px 10px",
                fontSize: 12,
                fontWeight: 600,
                maxWidth: 190,
                cursor: "pointer",
              }}
            >
              {db.leagues.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nombre}
                </option>
              ))}
            </select>
          </div>
          <nav
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              flex: 1,
              minWidth: 0,
            }}
          >
            {visible.map((it) => {
              const active =
                view.name === it.name || (it.name === "matches" && view.name === "match");
              const Icon = it.icon;
              return (
                <button
                  type="button"
                  key={it.name}
                  onClick={() => setView({ name: it.name })}
                  className="font-mono-tech"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flexShrink: 0,
                    padding: "8px 11px",
                    fontSize: 12,
                    fontWeight: active ? 800 : 500,
                    textTransform: "uppercase",
                    border: "none",
                    cursor: "pointer",
                    background: active ? FLUOR : "transparent",
                    color: active ? ON_FLUOR : MUTED,
                  }}
                >
                  <Icon size={14} strokeWidth={2.3} />
                  <span>{it.label}</span>
                </button>
              );
            })}
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            {canEdit && (
              <span
                className="font-mono-tech"
                style={{
                  padding: "5px 9px",
                  fontSize: 10,
                  fontWeight: 800,
                  background: rolDestacado ? ACCENT_SOFT : ELEVATED,
                  color: rolDestacado ? ACCENT_TEXT : MUTED,
                  border: `1px solid ${rolDestacado ? ACCENT_LINE : LINE}`,
                }}
              >
                {rolEtiqueta}
              </span>
            )}
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={themeLabel}
                title={themeLabel}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 36,
                  width: 36,
                  flexShrink: 0,
                  border: `1px solid ${LINE}`,
                  background: "transparent",
                  color: MUTED,
                  cursor: "pointer",
                }}
              >
                {isLight ? <Moon size={15} /> : <Sun size={15} />}
              </button>
            )}
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                aria-label="Aviso de privacidad y uso de datos"
                title="Aviso de privacidad"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 36,
                  width: 36,
                  flexShrink: 0,
                  border: `1px solid ${LINE}`,
                  background: "transparent",
                  color: MUTED,
                  cursor: "pointer",
                }}
              >
                <FileText size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={authClick}
              disabled={st === "pending"}
              aria-busy={st === "pending"}
              title={canEdit && st === "idle" ? userEmail : undefined}
              className="font-mono-tech"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                flexShrink: 0,
                minWidth: 120,
                padding: "8px 12px",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.06em",
                border: `1px solid ${canEdit ? ACCENT_LINE : LINE}`,
                background: INK,
                color: authColor,
                cursor: st === "pending" ? "default" : "pointer",
              }}
            >
              {authIcon(14)}
              <span>{authLabel}</span>
            </button>
          </div>
        </div>
      </header>

      <header
        className="topbar-mobile"
        style={{
          background: SURFACE,
          borderBottom: `1px solid ${LINE}`,
          position: "sticky",
          top: 0,
          zIndex: 40,
          paddingTop: "env(safe-area-inset-top, 0px)",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)",
            alignItems: "center",
            gap: 8,
            padding: "6px 14px",
            minHeight: 54,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            <button
              type="button"
              aria-label="Abrir menú"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              style={iconBtn}
            >
              <MenuIcon size={24} />
            </button>
            <span
              className="font-display"
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                fontSize: 15,
                fontWeight: 900,
                letterSpacing: "-0.02em",
                color: ACCENT_TEXT,
              }}
            >
              ESTADISTIK
            </span>
          </div>
          <span
            className="font-mono-tech"
            style={{
              whiteSpace: "nowrap",
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: TEXT,
              textAlign: "center",
            }}
          >
            {pageTitle}
          </span>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 2,
              minWidth: 0,
            }}
          >
            {onToggleTheme && (
              <button
                type="button"
                aria-label={themeLabel}
                title={themeLabel}
                onClick={onToggleTheme}
                style={{ ...iconBtn, color: MUTED }}
              >
                {isLight ? <Moon size={18} /> : <Sun size={18} />}
              </button>
            )}
            <button
              type="button"
              aria-label={authLabel}
              aria-busy={st === "pending"}
              onClick={authClick}
              disabled={st === "pending"}
              style={{ ...iconBtn, color: authColor }}
            >
              {authIcon(19)}
            </button>
          </div>
        </div>
      </header>

      <div
        className={`menu-sheet${menuOpen ? " open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Menú principal"
        aria-hidden={!menuOpen}
        style={{ background: INK }}
        onTouchStart={(e) => {
          touchY.current = e.touches[0].clientY;
        }}
        onTouchEnd={(e) => {
          if (e.changedTouches[0].clientY - touchY.current > 90) setMenuOpen(false);
        }}
      >
        <div
          className="menu-panel"
          style={{
            display: "flex",
            flexDirection: "column",
            padding:
              "calc(8px + env(safe-area-inset-top, 0px)) 20px calc(20px + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: `1px solid ${LINE}`,
              paddingBottom: 12,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                className="font-mono-tech"
                style={{
                  display: "flex",
                  height: 32,
                  padding: "0 8px",
                  alignItems: "center",
                  justifyContent: "center",
                  background: FLUOR,
                  color: ON_FLUOR,
                  fontWeight: 900,
                  fontSize: 12,
                }}
              >
                EST
              </span>
              <span
                className="font-display"
                style={{ fontSize: 20, fontWeight: 900, letterSpacing: "-0.02em", color: TEXT }}
              >
                ESTADISTIK
              </span>
            </span>
            <button
              type="button"
              aria-label="Cerrar menú"
              onClick={() => setMenuOpen(false)}
              style={iconBtn}
            >
              <X size={26} />
            </button>
          </div>

          <div style={{ flex: 1 }} />

          {canEdit && (
            <div
              className="font-mono-tech"
              style={{
                marginBottom: 12,
                padding: "8px 12px",
                border: `1px solid ${rolDestacado ? ACCENT_LINE : LINE}`,
                background: SURFACE,
                fontSize: 11,
                color: rolDestacado ? ACCENT_TEXT : MUTED,
              }}
            >
              ROL:{" "}
              <strong>
                {isAdmin ? "ADMINISTRADOR" : isLigaOrganizer ? "ORGANIZADOR" : "PLANILLERO"}
              </strong>{" "}
              ({userEmail})
            </div>
          )}

          <label
            htmlFor="menu-liga"
            className="font-mono-tech"
            style={{
              marginBottom: 6,
              fontSize: 11,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: MUTED,
            }}
          >
            LIGA_ACTIVA
          </label>
          <select
            id="menu-liga"
            className="menu-select font-mono-tech"
            value={liga?.id || ""}
            onChange={(e) => {
              setLigaId(e.target.value);
              go("home");
            }}
            style={{
              width: "100%",
              minHeight: 48,
              border: `1px solid ${LINE}`,
              background: SURFACE,
              color: TEXT,
              padding: "0 14px",
              fontWeight: 600,
            }}
          >
            {db.leagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre}
              </option>
            ))}
          </select>

          <nav
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 1,
              background: LINE,
              border: `1px solid ${LINE}`,
              marginTop: 16,
            }}
          >
            {visible.map((it) => {
              const active =
                view.name === it.name || (it.name === "matches" && view.name === "match");
              const Icon = it.icon;
              return (
                <button
                  type="button"
                  key={it.name}
                  onClick={() => go(it.name)}
                  aria-current={active ? "page" : undefined}
                  className="font-mono-tech"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    minHeight: 54,
                    padding: "0 18px",
                    border: "none",
                    textAlign: "left",
                    fontSize: 15,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    cursor: "pointer",
                    background: active ? FLUOR : SURFACE,
                    color: active ? ON_FLUOR : TEXT,
                  }}
                >
                  <Icon size={20} strokeWidth={2.2} />
                  <span>{it.label}</span>
                </button>
              );
            })}
          </nav>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="font-mono-tech"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                minHeight: 50,
                marginTop: 16,
                border: `1px solid ${LINE}`,
                background: SURFACE,
                color: TEXT,
                fontSize: 13,
                fontWeight: 700,
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              {isLight ? <Moon size={16} /> : <Sun size={16} />}
              <span>{isLight ? "TEMA OSCURO" : "TEMA CLARO"}</span>
            </button>
          )}

          {onOpenPrivacy && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenPrivacy();
              }}
              className="font-mono-tech"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                minHeight: 50,
                marginTop: 16,
                border: `1px solid ${LINE}`,
                background: SURFACE,
                color: MUTED,
                fontSize: 13,
                fontWeight: 700,
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              <FileText size={16} />
              <span>PRIVACIDAD Y DATOS</span>
            </button>
          )}

          <button
            type="button"
            onClick={menuAuthClick}
            className="font-mono-tech"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              minHeight: 50,
              marginTop: 16,
              border: `1px solid ${canEdit ? ACCENT_LINE : LINE}`,
              background: SURFACE,
              color: canEdit ? ACCENT_TEXT : TEXT,
              fontSize: 13,
              fontWeight: 700,
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            {canEdit ? <LogOut size={16} /> : <LogIn size={16} />}
            <span>{canEdit ? "CERRAR SESIÓN" : "INGRESO ORGANIZADORES"}</span>
          </button>
        </div>
      </div>
    </>
  );
}
