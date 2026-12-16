import { useEffect, useState } from "react";
import { Check, Plus, ShieldCheck, UserMinus, Users, X } from "lucide-react";
import {
  ACCENT_LINE,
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
  inputStyle,
  labelStyle,
} from "../lib/constants";
import {
  buildOfficialsCatalog,
  canonicalPersonKey,
  deleteOfficialFromCatalog,
  hasSamePerson,
} from "../lib/officialsCatalog";
import OfficialDropdown from "./OfficialDropdown";
import {
  MAX_PLANILLEROS,
  esNombrePlanilleroValido,
  formatPlanilleros,
  limpiarNombrePlanillero,
  parsePlanilleros,
} from "../lib/planilleros";
import { supabase } from "../lib/supabase";

const mobileFieldStyle = {
  ...inputStyle,
  minHeight: 44,
  fontSize: 16,
};

/**
 * Verifica que los datos mínimos obligatorios antes de iniciar el partido estén cargados.
 */
export function isPreMatchSetupComplete({
  planilleros = [],
  arbitro1 = "",
  rosterConfirmed = false,
}) {
  const planillerosValidos = planilleros.filter((n) => esNombrePlanilleroValido(n));
  return (
    planillerosValidos.length >= 2 && esNombrePlanilleroValido(arbitro1) && Boolean(rosterConfirmed)
  );
}

export default function PreMatchSetupModal({
  match,
  teamAName,
  teamBName,
  playersA = [],
  playersB = [],
  initialOfficials = {},
  defaultDtA = "",
  defaultDtB = "",
  initialNoJuegaMap = {},
  initialRosterConfirmed = false,
  canDeleteCatalog = false,
  mandatory = false,
  onSaved,
  onExitMatch,
}) {
  const [planilleros, setPlanilleros] = useState(() =>
    parsePlanilleros(match?.planillero_nombre || ""),
  );
  const [planilleroInput, setPlanilleroInput] = useState("");
  const [arbitro1, setArbitro1] = useState(initialOfficials.arbitro_1 || "");
  const [arbitro2, setArbitro2] = useState(initialOfficials.arbitro_2 || "");
  const dtA = defaultDtA || initialOfficials.entrenador_a || "";
  const dtB = defaultDtB || initialOfficials.entrenador_b || "";
  const [noJuegaMap, setNoJuegaMap] = useState(() => ({ ...initialNoJuegaMap }));
  const [rosterConfirmed, setRosterConfirmed] = useState(initialRosterConfirmed);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [catalog, setCatalog] = useState({ planillero: [], arbitro: [], entrenador: [] });

  const handleDeleteCatalogItem = async (rol, nombre) => {
    const key = canonicalPersonKey(nombre);
    setCatalog((prev) => ({
      ...prev,
      [rol]: (prev[rol] || []).filter((n) => canonicalPersonKey(n) !== key),
    }));
    await deleteOfficialFromCatalog(supabase, { rol, nombre });
  };

  useEffect(() => {
    setPlanilleros(parsePlanilleros(match?.planillero_nombre || ""));
  }, [match?.planillero_nombre]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [catRes, sigRes, matchRes] = await Promise.all([
        supabase.from("match_officials_catalog").select("rol, nombre"),
        supabase
          .from("match_signatures")
          .select("rol, nombre_firmante")
          .neq("rol", "jugador")
          .limit(300),
        supabase
          .from("matches")
          .select("planillero_nombre")
          .not("planillero_nombre", "is", null)
          .limit(200),
      ]);

      if (cancelled) return;

      setCatalog(
        buildOfficialsCatalog({
          catalogRows: !catRes.error ? catRes.data : [],
          signatureRows: !sigRes.error ? sigRes.data : [],
          matchRows: !matchRes.error ? matchRes.data : [],
        }),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const pendingPlanillero = limpiarNombrePlanillero(planilleroInput);
  const effectivePlanilleros =
    pendingPlanillero &&
    esNombrePlanilleroValido(pendingPlanillero) &&
    planilleros.length < MAX_PLANILLEROS &&
    !hasSamePerson(planilleros, pendingPlanillero)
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
    if (hasSamePerson(planilleros, pendingPlanillero)) {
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
    if (arbitro2 && hasSamePerson([arbitro1], arbitro2)) {
      setError("El árbitro asistente no puede ser la misma persona que el árbitro principal.");
      return;
    }
    if (!canSubmit || saving) {
      setError(
        "Completá al menos 2 planilleros, el 1er árbitro (nombre y apellido) y confirmá la lista de jugadores.",
      );
      return;
    }
    setSaving(true);
    setError("");

    try {
      const formattedPlanilleros = formatPlanilleros(effectivePlanilleros);
      const nowIso = new Date().toISOString();

      // 1) Preparar autoridades para match_signatures (sin pisar firmas existentes)
      const officialEntries = [
        { rol: "planillero", nombre_firmante: effectivePlanilleros[0] },
        { rol: "arbitro_1", nombre_firmante: limpiarNombrePlanillero(arbitro1) },
      ];
      if (esNombrePlanilleroValido(dtA)) {
        officialEntries.push({
          rol: "entrenador_a",
          nombre_firmante: limpiarNombrePlanillero(dtA),
        });
      }
      if (esNombrePlanilleroValido(dtB)) {
        officialEntries.push({
          rol: "entrenador_b",
          nombre_firmante: limpiarNombrePlanillero(dtB),
        });
      }
      if (esNombrePlanilleroValido(arbitro2)) {
        officialEntries.push({
          rol: "arbitro_2",
          nombre_firmante: limpiarNombrePlanillero(arbitro2),
        });
      }

      // 2) Preparar catálogo reutilizable
      const catalogRows = [
        ...effectivePlanilleros.map((nombre) => ({ rol: "planillero", nombre })),
        { rol: "arbitro", nombre: limpiarNombrePlanillero(arbitro1) },
        ...(esNombrePlanilleroValido(arbitro2)
          ? [{ rol: "arbitro", nombre: limpiarNombrePlanillero(arbitro2) }]
          : []),
        { rol: "entrenador", nombre: limpiarNombrePlanillero(dtA) },
        { rol: "entrenador", nombre: limpiarNombrePlanillero(dtB) },
      ].filter((r) => esNombrePlanilleroValido(r.nombre));

      // 3) Preparar estado no_juega de los jugadores en match_roster
      const allPlayers = [
        ...playersA.map((p) => ({ ...p, equipo_id: match.equipo_a_id })),
        ...playersB.map((p) => ({ ...p, equipo_id: match.equipo_b_id })),
      ];
      const rosterRows = allPlayers.map((p) => ({
        partido_id: match.id,
        equipo_id: p.equipo_id,
        jugador_id: p.id,
        dorsal: p.numero ?? null,
        no_juega: Boolean(noJuegaMap[p.id]),
        updated_at: nowIso,
      }));

      // Ejecutar en paralelo las operaciones independientes para reducir latencia
      const saveOfficials = async () => {
        const { data: existingRows, error: selErr } = await supabase
          .from("match_signatures")
          .select("id, rol")
          .eq("partido_id", match.id)
          .neq("rol", "jugador");
        if (selErr) throw selErr;

        const existingByRol = new Map((existingRows || []).map((r) => [r.rol, r.id]));
        const toInsert = [];
        const updatePromises = [];

        for (const entry of officialEntries) {
          const existingId = existingByRol.get(entry.rol);
          if (existingId) {
            updatePromises.push(
              supabase
                .from("match_signatures")
                .update({ nombre_firmante: entry.nombre_firmante, updated_at: nowIso })
                .eq("id", existingId),
            );
          } else {
            toInsert.push({
              partido_id: match.id,
              rol: entry.rol,
              nombre_firmante: entry.nombre_firmante,
              firma_data_url: null,
              firmado_en: null,
              habilitado_re_firma: false,
            });
          }
        }

        const sigOps = [...updatePromises];
        if (toInsert.length > 0) {
          sigOps.push(supabase.from("match_signatures").insert(toInsert));
        }
        const sigResults = await Promise.all(sigOps);
        for (const res of sigResults) {
          if (res?.error) throw res.error;
        }
      };

      const tasks = [
        supabase
          .from("matches")
          .update({ planillero_nombre: formattedPlanilleros })
          .eq("id", match.id)
          .then(({ error: err }) => {
            if (err) throw err;
          }),
        saveOfficials(),
      ];

      if (catalogRows.length > 0) {
        tasks.push(
          supabase
            .from("match_officials_catalog")
            .upsert(catalogRows, { onConflict: "rol,nombre", ignoreDuplicates: true }),
        );
      }

      if (rosterRows.length > 0) {
        tasks.push(
          supabase
            .from("match_roster")
            .upsert(rosterRows, { onConflict: "partido_id,jugador_id" })
            .then(({ error: err }) => {
              if (err) throw err;
            }),
        );
      }

      await Promise.all(tasks);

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
        background: MODAL_BACKDROP,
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
              <ShieldCheck size={14} /> PASO 1 DE 2 · REGISTRO PREVIO DE AUTORIDADES
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>
              {teamAName} vs {teamBName}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: MUTED }}>
              Completá al menos 2 planilleros, 1er árbitro y confirmá los jugadores. Luego pasarás a
              las firmas obligatorias de autoridades (los jugadores firman después).
            </p>
          </div>
        </div>

        {/* 1. Planilleros */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>
            PLANILLEROS (MÍN. 2 · {planilleros.length}/{MAX_PLANILLEROS}) *
          </label>
          {catalog.planillero.length > 0 && planilleros.length < MAX_PLANILLEROS && (
            <div style={{ marginBottom: 8 }}>
              <OfficialDropdown
                value=""
                options={catalog.planillero.filter((n) => !hasSamePerson(planilleros, n))}
                onSelect={(chosen) => {
                  if (!chosen) return;
                  if (!hasSamePerson(planilleros, chosen)) {
                    setPlanilleros((prev) => [...prev, chosen]);
                    setError("");
                  }
                }}
                allowNew={false}
                canDelete={canDeleteCatalog}
                onDeleteOption={(nombre) => handleDeleteCatalogItem("planillero", nombre)}
                placeholder="Elegir planillero guardado..."
                ariaLabel="Seleccionar planillero guardado"
              />
            </div>
          )}
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input
              type="text"
              value={planilleroInput}
              onChange={(e) => setPlanilleroInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
                  e.preventDefault();
                  handleAddPlanillero();
                }
              }}
              placeholder="O cargá uno nuevo (Nombre y apellido)..."
              style={{ ...mobileFieldStyle, flex: 1 }}
            />
            <button
              type="button"
              onClick={handleAddPlanillero}
              disabled={planilleros.length >= MAX_PLANILLEROS}
              style={{
                ...btnPrimary,
                minHeight: 44,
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
          {planilleros.length > 1 && (
            <p style={{ fontSize: 11, color: ACCENT_TEXT, margin: "6px 0 0" }}>
              Firma como Responsable de mesa de control: <strong>{planilleros[0]}</strong>.
            </p>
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
          <OfficialPickerField
            label="ÁRBITRO PRINCIPAL (NOMBRE Y APELLIDO) *"
            value={arbitro1}
            onChange={setArbitro1}
            options={catalog.arbitro.filter((n) => !hasSamePerson([arbitro2], n))}
            canDelete={canDeleteCatalog}
            onDeleteOption={(nombre) => handleDeleteCatalogItem("arbitro", nombre)}
            placeholder="Ej: Carlos Pérez"
            required
          />
          <OfficialPickerField
            label="ÁRBITRO ASISTENTE (OPCIONAL)"
            value={arbitro2}
            onChange={setArbitro2}
            options={catalog.arbitro.filter((n) => !hasSamePerson([arbitro1], n))}
            canDelete={canDeleteCatalog}
            onDeleteOption={(nombre) => handleDeleteCatalogItem("arbitro", nombre)}
            placeholder="Nombre y apellido (si hay)"
            optionalLabel="Sin asistente (opcional)"
          />
          <div>
            <label style={labelStyle}>{`DT ${teamAName?.toUpperCase()} (DESDE EQUIPOS)`}</label>
            <div
              style={{
                ...mobileFieldStyle,
                display: "flex",
                alignItems: "center",
                background: ELEVATED,
                color: dtA ? TEXT : RED,
                fontWeight: 700,
              }}
            >
              {dtA || "Sin entrenador asignado en EQUIPOS"}
            </div>
          </div>
          <div>
            <label style={labelStyle}>{`DT ${teamBName?.toUpperCase()} (DESDE EQUIPOS)`}</label>
            <div
              style={{
                ...mobileFieldStyle,
                display: "flex",
                alignItems: "center",
                background: ELEVATED,
                color: dtB ? TEXT : RED,
                fontWeight: 700,
              }}
            >
              {dtB || "Sin entrenador asignado en EQUIPOS"}
            </div>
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
              background: DANGER_BG,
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
            <button
              type="button"
              onClick={onExitMatch}
              style={{ ...btnGhost, minHeight: 44, fontSize: 12 }}
            >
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
              minHeight: 44,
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
            <span>{saving ? "Guardando..." : "Guardar y pasar a firmas"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

function OfficialPickerField({
  label,
  value,
  onChange,
  options = [],
  canDelete = false,
  onDeleteOption,
  placeholder,
  required = false,
  optionalLabel = "Seleccionar guardado...",
}) {
  const matchedOption = options.find(
    (opt) => canonicalPersonKey(opt) === canonicalPersonKey(value),
  );
  const [manualMode, setManualMode] = useState(
    () => options.length === 0 || (Boolean(value.trim()) && !matchedOption),
  );

  useEffect(() => {
    if (options.length === 0) {
      setManualMode(true);
    } else if (value.trim() && !hasSamePerson(options, value)) {
      setManualMode(true);
    }
  }, [options, value]);

  return (
    <div>
      <label style={labelStyle}>{label}</label>
      {options.length > 0 && !manualMode ? (
        <OfficialDropdown
          value={matchedOption || ""}
          options={options}
          onSelect={(chosen) => onChange(chosen)}
          onNewClick={() => {
            setManualMode(true);
            onChange("");
          }}
          canDelete={canDelete}
          onDeleteOption={(nombre) => {
            onDeleteOption?.(nombre);
            if (canonicalPersonKey(value) === canonicalPersonKey(nombre)) {
              onChange("");
            }
          }}
          placeholder={optionalLabel}
          ariaLabel={label}
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <input
            type="text"
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            style={mobileFieldStyle}
          />
          {options.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setManualMode(false);
                if (!matchedOption) onChange("");
              }}
              className="font-mono-tech"
              style={{
                alignSelf: "flex-start",
                background: "transparent",
                border: "none",
                padding: 0,
                fontSize: 10,
                fontWeight: 700,
                color: ACCENT_TEXT,
                cursor: "pointer",
              }}
            >
              Elegir de guardados ({options.length})
            </button>
          )}
        </div>
      )}
    </div>
  );
}
