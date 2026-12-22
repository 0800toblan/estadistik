// Constantes y tokens globales de la aplicación

export const ADMIN_EMAIL = "toblanqui@outlook.com";
export const isSuperAdmin = (email) => (email || "").trim().toLowerCase() === ADMIN_EMAIL;

export const STAT_FIELDS = [
  { key: "puntos", label: "Puntos", short: "Pts" },
  { key: "tiros", label: "Tiros", short: "Tiros" },
  { key: "asistencias", label: "Asistencias", short: "Asist" },
  { key: "rebotes", label: "Rebotes", short: "Reb" },
  { key: "robos", label: "Recuperaciones", short: "Rec" },
  { key: "perdidas", label: "Pérdidas", short: "Pérd" },
];

export const SEXO = {
  varon: { sim: "♂", nombre: "Varón", color: "var(--sexo-varon)" },
  mujer: { sim: "♀", nombre: "Mujer", color: "var(--sexo-mujer)" },
};

export const EN_CANCHA = 8;
export const POR_ZONA = 4;
export const POR_SEXO = 2;
export const MAX_CAMBIOS = 8;
export const SEGUNDOS_POR_TIEMPO = 25 * 60;
export const MINUTOS_POR_EQUIPO = 2;

export const EXTRA_FIELDS = ["free_pass", "penales", "amarillas", "rojas"];

export const TEAM_SEED = [
  "La Patriada A",
  "La Patriada B",
  "Escorpiones",
  "Fosforitos",
  "Uruguay Korf",
  "CEF 102",
];

export const SAVE_DELAY = 150;

// Paleta 60-30-10 adaptativa (Oscuro Asfalto + Flúor / Claro Suizo Flúor)
export const INK = "var(--bg-asphalt)";
export const SURFACE = "var(--bg-surface)";
export const ELEVATED = "var(--bg-elevated)";
export const LINE = "var(--border-grid)";
export const LINE_SOFT = "var(--border-soft)";
export const CLUB = "var(--club-primary)";
export const FLUOR = "var(--accent-primary)";
export const ON_FLUOR = "var(--accent-on)";
export const ACCENT_TEXT = "var(--accent-text)";
export const ACCENT_SOFT = "var(--accent-soft)";
export const ACCENT_LINE = "var(--accent-line)";
export const ACCENT_TINT = "var(--accent-tint)";
export const GOLD = "var(--gold)";
export const ON_GOLD = "var(--gold-on)";
export const GOLD_SOFT = "var(--gold-soft)";
export const GOLD_LINE = "var(--gold-line)";
export const TEXT = "var(--text-main)";
export const MUTED = "var(--text-muted)";
export const FAINT = "var(--text-faint)";
export const RED = "var(--danger)";
export const RED_SOFT = "var(--danger-soft)";
export const DANGER_BG = "var(--danger-bg)";
export const DANGER_STRONG_BG = "var(--danger-strong-bg)";
export const ORANGE = "var(--warning)";
export const ORANGE_SOFT = "var(--warning-soft)";
export const WARNING_BG = "var(--warning-bg)";
export const AMBER_BG = "var(--amber-bg)";
export const YELLOW_TEXT = "var(--yellow-text)";
export const YELLOW_BORDER = "var(--yellow-border)";
export const MARQUEE_BG = "var(--marquee-bg)";
export const MARQUEE_TEXT = "var(--marquee-text)";
export const MODAL_BACKDROP = "var(--modal-backdrop)";
export const CARD_BORDER_SUBTLE = "var(--card-border-subtle)";

export const COLOR_A = {
  ring: "var(--team-a-ring)",
  bg: "var(--team-a-bg)",
  text: "var(--team-a-text)",
  bar: "var(--team-a-bar)",
};
export const COLOR_B = {
  ring: "var(--team-b-ring)",
  bg: "var(--team-b-bg)",
  text: "var(--team-b-text)",
  bar: "var(--team-b-bar)",
};

export const ACCIONES = [
  { id: "gol", label: "Gol", field: "puntos", val: (x) => x.puntos, tono: "gol" },
  { id: "fallo", label: "Fallo", field: "tiros", val: (x) => x.tiros - x.puntos },
  { id: "asist", label: "Asist.", field: "asistencias", val: (x) => x.asistencias },
  { id: "reb", label: "Reb.", field: "rebotes", val: (x) => x.rebotes },
  { id: "robo", label: "Recup.", field: "robos", val: (x) => x.robos },
  { id: "perd", label: "Pérd.", field: "perdidas", val: (x) => x.perdidas },
  { id: "fp", label: "Free pass", field: "free_pass", val: (x) => x.free_pass, tono: "falta" },
  { id: "pen", label: "Penal", field: "penales", val: (x) => x.penales, tono: "falta" },
  { id: "am", label: "Amarilla", field: "amarillas", val: (x) => x.amarillas, tono: "amarilla" },
  { id: "ro", label: "Roja", field: "rojas", val: (x) => x.rojas, tono: "roja" },
];

// Estilos reutilizables (se irán migrando a clases de Tailwind)
export const cardStyle = { borderRadius: 0, border: `1px solid ${LINE}`, background: SURFACE };
export const inputStyle = {
  width: "100%",
  borderRadius: 0,
  border: `1px solid ${LINE}`,
  background: INK,
  color: TEXT,
  padding: "10px 12px",
  fontSize: 14,
  outline: "none",
  boxSizing: "border-box",
};
export const labelStyle = {
  display: "block",
  marginBottom: 6,
  fontSize: 11,
  fontWeight: 700,
  fontFamily: "'JetBrains Mono', monospace",
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  color: MUTED,
};
export const btnPrimary = {
  borderRadius: 0,
  padding: "10px 16px",
  fontWeight: 800,
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 12,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  color: ON_FLUOR,
  background: FLUOR,
  border: "none",
  cursor: "pointer",
};
export const btnGhost = {
  borderRadius: 0,
  padding: "8px 16px",
  fontWeight: 600,
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 12,
  textTransform: "uppercase",
  color: TEXT,
  background: ELEVATED,
  border: `1px solid ${LINE}`,
  cursor: "pointer",
};
export const btnDanger = {
  borderRadius: 0,
  padding: "8px 16px",
  fontWeight: 800,
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 12,
  textTransform: "uppercase",
  color: "white",
  background: "#B91C1C",
  border: "none",
  cursor: "pointer",
};

export const TIMER_PORTABLE_URL =
  "https://github.com/0800toblan/estadistik/releases/download/timer-v1.0.0/korfball-timer-portable.zip";

export { DONATION_URL } from "./donation";
