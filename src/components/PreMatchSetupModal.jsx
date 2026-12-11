import { useEffect, useState } from "react";
import { Check, Plus, ShieldCheck, UserMinus, Users, X } from "lucide-react";
import {
  ACCENT_LINE,
  ACCENT_SOFT,
  ACCENT_TEXT,
  ELEVATED,
  FLUOR,
  GOLD,
  GOLD_SOFT,
  INK,
  LINE,
  MUTED,
  ON_FLUOR,
  RED,
  SURFACE,
  TEXT,
  btnGhost,
  btnPrimary,
  inputStyle,
  labelStyle,
} from "../lib/constants";
import {
  MAX_PLANILLEROS,
  esNombrePlanilleroValido,
  formatPlanilleros,
  limpiarNombrePlanillero,
  parsePlanilleros,
} from "../lib/planilleros";
import { supabase } from "../lib/supabase";

/**
 * Verifica que los datos mínimos obligatorios antes de iniciar el partido estén cargados.
 */
export function isPreMatchSetupComplete({
  planilleros = [],
  arbitro1 = "",
  dtA = "",
  dtB = "",
  rosterConfirmed = false,
}) {
  return (
    planilleros.some((n) => esNombrePlanilleroValido(n)) &&
    esNombrePlanilleroValido(arbitro1) &&
    esNombrePlanilleroValido(dtA) &&
    esNombrePlanilleroValido(dtB) &&
    Boolean(rosterConfirmed)
  );
}

export default function PreMatchSetupModal({
  match,
  teamAName,
  teamBName,
  playersA = [],
  playersB = [],
  initialOfficials = {},
  initialNoJuegaMap = {},
  initialRosterConfirmed = false,
  mandatory = false,
  onSaved,
  onExitMatch,
  onClose,
}) {
  const [planilleros, setPlanilleros] = useState(() =>
    parsePlanilleros(match?.planillero_nombre || ""),
  );
  const [planilleroInput, setPlanilleroInput] = useState("");
  const [arbitro1, setArbitro1] = useState(initialOfficials.arbitro_1 || "");
  const [arbitro2, setArbitro2] = useState(initialOfficials.arbitro_2 || "");
  const [dtA, setDtA] = useState(initialOfficials.entrenador_a || "");
  const [dtB, setDtB] = useState(initialOfficials.entrenador_b || "");
  const [noJuegaMap, setNoJuegaMap] = useState(() => ({ ...initialNoJuegaMap }));
  const [rosterConfirmed, setRosterConfirmed] = useState(initialRosterConfirmed);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setPlanilleros(parsePlanilleros(match?.planillero_nombre || ""));
  }, [match?.planillero_nombre]);

  const pendingPlanillero = limpiarNombrePlanillero(planilleroInput);
  const effectivePlanilleros =
    pendingPlanillero &&
    esNombrePlanilleroValido(pendingPlanillero) &&
    planilleros.length < MAX_PLANILLEROS &&
    !planilleros.some((n) => n.toLowerCase() === pendingPlanillero.toLowerCase())
      ? [...planilleros, pendingPlanillero]
      : planilleros;

  const canSubmit = isPreMatchSetupComplete({
    planilleros: effectivePlanilleros,
    arbitro1,
    dtA,
    dtB,
    rosterConfirmed,
  });

  const handleAddPlanillero = () => {
    if (planilleros.length >= MAX_PLANILLEROS) {
      setError(`Máximo ${MAX_PLANILLEROS} planilleros por partido.`);
      return;
    }
    if (!esNombrePlanilleroValido(pendingPlanillero)) {
      setError("Ingresá nombre y apellido del planillero.");
      return;
    }
    if (planilleros.some((n) => n.toLowerCase() === pendingPlanillero.toLowerCase())) {
      setError("Ese planillero ya está agregado.");
      return;
    }
    setPlanilleros((prev) => [...prev, pendingPlanillero]);
    setPlanilleroInput("");
    setError("");
  };

  const toggleNoJuega = (playerId) => {
    setNoJuegaMap((prev) => ({ ...prev, [playerId]: !prev[playerId] }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canSubmit || saving) {
      setError(
        "Completá planillero, árbitro principal, ambos DT (nombre y apellido) y confirmá la lista de jugadores.",
      );
      return;
    }
    setSaving(true);
    setError("");

    try {
      const formattedPlanilleros = formatPlanilleros(effectivePlanilleros);

      // 1) Guardar planillero_nombre en matches
      const { error: matchErr } = await supabase
        .from("matches")
        .update({ planillero_nombre: formattedPlanilleros })
        .eq("id", match.id);
      if (matchErr) throw matchErr;

      // 2) Guardar autoridades en match_signatures (sin pisar firmas existentes si hubiera)
      const officialEntries = [
        { rol: "planillero", nombre_firmante: effectivePlanilleros[0] },
        { rol: "arbitro_1", nombre_firmante: limpiarNombrePlanillero(arbitro1) },
        { rol: "entrenador_a", nombre_firmante: limpiarNombrePlanillero(dtA) },
        { rol: "entrenador_b", nombre_firmante: limpiarNombrePlanillero(dtB) },
      ];
      if (esNombrePlanilleroValido(arbitro2)) {
        officialEntries.push({
          rol: "arbitro_2",
          nombre_firmante: limpiarNombrePlanillero(arbitro2),
        });
      }

      for (const entry of officialEntries) {
        const { data: existing, error: selErr } = await supabase
          .from("match_signatures")
          .select("id")
          .eq("partido_id", match.id)
          .eq("rol", entry.rol)
          .maybeSingle();

        if (selErr) throw selErr;

        if (existing) {
          const { error: updErr } = await supabase
            .from("match_signatures")
            .update({
              nombre_firmante: entry.nombre_firmante,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing.id);
          if (updErr) throw updErr;
        } else {
          const { error: insErr } = await supabase.from("match_signatures").insert({
            partido_id: match.id,
            rol: entry.rol,
            nombre_firmante: entry.nombre_firmante,
            firma_data_url: null,
            firmado_en: null,
            habilitado_re_firma: false,
          });
          if (insErr) throw insErr;
        }
      }

      // 3) Guardar estado no_juega de los jugadores en match_roster
      const allPlayers = [
        ...playersA.map((p) => ({ ...p, equipo_id: match.equipo_a_id })),
        ...playersB.map((p) => ({ ...p, equipo_id: match.equipo_b_id })),
      ];
      if (allPlayers.length > 0) {
        const rows = allPlayers.map((p) => ({
          partido_id: match.id,
          equipo_id: p.equipo_id,
          jugador_id: p.id,
          dorsal: p.numero ?? null,
          no_juega: Boolean(noJuegaMap[p.id]),
          updated_at: new Date().toISOString(),
        }));
        const { error: rosterErr } = await supabase
          .from("match_roster")
          .upsert(rows, { onConflict: "partido_id,jugador_id" });
        if (rosterErr) throw rosterErr;
      }

      onSaved?.({
        planillero_nombre: formattedPlanilleros,
        officials: {
          planillero: effectivePlanilleros[0],
          arbitro_1: limpiarNombrePlanillero(arbitro1),
          arbitro_2: limpiarNombrePlanillero(arbitro2),
          entrenador_a: limpiarNombrePlanillero(dtA),
          entrenador_b: limpiarNombrePlanillero(dtB),
        },
        noJuegaMap,
      });
    } catch (err) {
      setError(err?.message || "No se pudieron guardar los datos del partido.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        background: "rgba(5, 6, 8, 0.84)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
        overflowY: "auto",
      }}
    >
      <form
        onSubmit={handleSave}
        style={{
          width: "100%",
          maxWidth: 760,
          maxHeight: "94vh",
          overflowY: "auto",
          background: SURFACE,
          border: `1px solid ${LINE}`,
          padding: 20,
          color: TEXT,
          boxShadow: "0 24px 64px rgba(0,0,0,0.65)",
        }}
      >
        {/* Header */}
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
              <ShieldCheck size={14} /> REGISTRO OBLIGATORIO DE PLANILLERO
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>
              {teamAName} vs {teamBName}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: MUTED }}>
              Completá los datos mínimos antes de comenzar el partido. Las firmas digitales se
              pueden tomar al finalizar.
            </p>
          </div>
          {!mandatory && onClose && (
            <button
              type="button"
              onClick={onClose}
              style={{ ...btnGhost, padding: "6px 8px" }}
              aria-label="Cerrar"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* 1. Planilleros */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>
            PLANILLERO/S ({planilleros.length}/{MAX_PLANILLEROS}) *
          </label>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input
              type="text"
              value={planilleroInput}
              onChange={(e) => setPlanilleroInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddPlanillero();
                }
              }}
              placeholder="Nombre y apellido del planillero..."
              style={{ ...inputStyle, flex: 1 }}
            />
            <button
              type="button"
              onClick={handleAddPlanillero}
              disabled={planilleros.length >= MAX_PLANILLEROS}
              style={{
                ...btnPrimary,
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "0 14px",
                opacity: planilleros.length >= MAX_PLANILLEROS ? 0.5 : 1,
              }}
            >
              <Plus size={14} /> Agregar
            </button>
          </div>
          {planilleros.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {planilleros.map((nombre, idx) => (
                <span
                  key={`${nombre}-${idx}`}
                  className="font-mono-tech"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                    background: INK,
                    border: `1px solid ${ACCENT_LINE}`,
                  }}
                >
                  {nombre}
                  <button
                    type="button"
                    onClick={() => setPlanilleros((prev) => prev.filter((_, i) => i !== idx))}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: MUTED,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 2. Árbitros y Directores Técnicos */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <label style={labelStyle}>ÁRBITRO PRINCIPAL (NOMBRE Y APELLIDO) *</label>
            <input
              type="text"
              required
              value={arbitro1}
              onChange={(e) => setArbitro1(e.target.value)}
              placeholder="Ej: Carlos Pérez"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>ÁRBITRO ASISTENTE (OPCIONAL)</label>
            <input
              type="text"
              value={arbitro2}
              onChange={(e) => setArbitro2(e.target.value)}
              placeholder="Nombre y apellido (si hay)"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>DT {teamAName?.toUpperCase()} (NOMBRE Y APELLIDO) *</label>
            <input
              type="text"
              required
              value={dtA}
              onChange={(e) => setDtA(e.target.value)}
              placeholder="Ej: Laura Gómez"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>DT {teamBName?.toUpperCase()} (NOMBRE Y APELLIDO) *</label>
            <input
              type="text"
              required
              value={dtB}
              onChange={(e) => setDtB(e.target.value)}
              placeholder="Ej: Martín Díaz"
              style={inputStyle}
            />
          </div>
        </div>

        {/* 3. Confirmación de jugadores que NO JUEGAN */}
        <div
          style={{
            border: `1px solid ${LINE}`,
            background: ELEVATED,
            padding: 12,
            marginBottom: 14,
          }}
        >
          <div
            className="font-mono-tech"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: 11,
              fontWeight: 800,
              color: ACCENT_TEXT,
              marginBottom: 8,
            }}
          >
            <Users size={14} /> CONFIRMAR JUGADORES AUSENTES ("NO JUEGA")
          </div>
          <p style={{ fontSize: 11, color: MUTED, margin: "0 0 10px" }}>
            Marcá si algún jugador del plantel NO juega esta fecha para que quede asentado en la
            planilla.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 12,
              maxHeight: 220,
              overflowY: "auto",
            }}
          >
            {[
              { title: teamAName, list: playersA },
              { title: teamBName, list: playersB },
            ].map((team) => (
              <div
                key={team.title}
                style={{ border: `1px solid ${LINE}`, background: INK, padding: 8 }}
              >
                <div
                  className="font-mono-tech"
                  style={{ fontSize: 10, fontWeight: 800, color: MUTED, marginBottom: 6 }}
                >
                  {team.title}
                </div>
                {team.list.length === 0 ? (
                  <p style={{ fontSize: 11, color: MUTED, margin: 0 }}>Sin jugadores</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {team.list.map((p) => {
                      const noJuega = Boolean(noJuegaMap[p.id]);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleNoJuega(p.id)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            padding: "5px 8px",
                            fontSize: 12,
                            textAlign: "left",
                            cursor: "pointer",
                            background: noJuega ? GOLD_SOFT : "transparent",
                            border: `1px solid ${noJuega ? GOLD : LINE}`,
                            color: noJuega ? GOLD : TEXT,
                          }}
                        >
                          <span style={{ textDecoration: noJuega ? "line-through" : "none" }}>
                            {p.numero !== null && p.numero !== undefined ? `#${p.numero} ` : ""}
                            {p.nombre}
                          </span>
                          <span
                            className="font-mono-tech"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              fontSize: 10,
                              fontWeight: 800,
                            }}
                          >
                            <UserMinus size={11} />
                            {noJuega ? "NO JUEGA" : "JUEGA"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginTop: 10,
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              color: rosterConfirmed ? ACCENT_TEXT : TEXT,
            }}
          >
            <input
              type="checkbox"
              checked={rosterConfirmed}
              onChange={(e) => setRosterConfirmed(e.target.checked)}
              style={{ width: 16, height: 16, accentColor: FLUOR }}
            />
            <span>Confirmo qué jugadores juegan y quiénes NO juegan esta fecha.</span>
          </label>
        </div>

        {error && (
          <p
            style={{
              margin: "0 0 12px",
              padding: "8px 10px",
              background: "rgba(239,68,68,0.12)",
              border: `1px solid ${RED}`,
              color: RED,
              fontSize: 12,
            }}
          >
            {error}
          </p>
        )}

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          {mandatory && onExitMatch ? (
            <button type="button" onClick={onExitMatch} style={{ ...btnGhost, fontSize: 12 }}>
              Volver a partidos
            </button>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={!canSubmit || saving}
            style={{
              ...btnPrimary,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "10px 18px",
              background: canSubmit ? FLUOR : ELEVATED,
              color: canSubmit ? ON_FLUOR : MUTED,
              opacity: saving ? 0.6 : 1,
            }}
          >
            <Check size={15} />
            <span>{saving ? "Guardando..." : "Guardar y entrar al partido"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
