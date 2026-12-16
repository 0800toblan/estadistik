import React, { useEffect, useState } from "react";
import { Plus, Trash2, Pencil, Check, X } from "lucide-react";
import BackBar from "../components/BackBar";
import { EmptyState, Modal } from "../components/CommonModals";
import OfficialDropdown from "../components/OfficialDropdown";
import {
  ACCENT_LINE,
  ACCENT_TEXT,
  ELEVATED,
  FLUOR,
  INK,
  LINE,
  MUTED,
  ON_FLUOR,
  RED,
  SEXO,
  TEXT,
  btnDanger,
  btnGhost,
  btnPrimary,
  cardStyle,
  inputStyle,
  labelStyle,
} from "../lib/constants";
import { porGenero, verNombre } from "../lib/formatters";
import {
  buildOfficialsCatalog,
  canonicalPersonKey,
  deleteOfficialFromCatalog,
  hasSamePerson,
} from "../lib/officialsCatalog";
import { esNombrePlanilleroValido, limpiarNombrePlanillero } from "../lib/planilleros";
import { supabase } from "../lib/supabase";

export default function TeamsView({
  db,
  commit,
  setView,
  goBack,
  teamId,
  ligaId,
  liga,
  canEdit,
  isAdmin,
  isLigaOrganizer,
  setToast,
  teamsOf,
  uid,
}) {
  const equipos = teamsOf(db, ligaId);
  const selected = equipos.find((t) => t.id === teamId) || equipos[0] || null;
  const gestionaLiga = Boolean(isAdmin || isLigaOrganizer);
  const [form, setForm] = useState({ nombre: "", numero: "", sexo: "" });
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [nuevoEquipo, setNuevoEquipo] = useState("");
  const [deleteTeam, setDeleteTeam] = useState(null);
  const [coachCatalog, setCoachCatalog] = useState([]);
  const [coachDraft, setCoachDraft] = useState("");
  const [coachManual, setCoachManual] = useState(false);

  useEffect(() => {
    setCoachDraft(selected?.entrenador_nombre || "");
    setCoachManual(false);
  }, [selected?.id, selected?.entrenador_nombre]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [catRes, sigRes] = await Promise.all([
        supabase.from("match_officials_catalog").select("rol, nombre").eq("rol", "entrenador"),
        supabase
          .from("match_signatures")
          .select("rol, nombre_firmante")
          .in("rol", ["entrenador_a", "entrenador_b"])
          .limit(200),
      ]);
      if (cancelled) return;
      const teamCoachRows = (db.teams || [])
        .filter((t) => t.entrenador_nombre)
        .map((t) => ({ rol: "entrenador", nombre: t.entrenador_nombre }));
      const built = buildOfficialsCatalog({
        catalogRows: [...(!catRes.error ? catRes.data : []), ...teamCoachRows],
        signatureRows: !sigRes.error ? sigRes.data : [],
      });
      setCoachCatalog(built.entrenador || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [db.teams]);

  const guardarEntrenadorEquipo = async (nombreRaw) => {
    if (!gestionaLiga || !selected) return;
    const clean = limpiarNombrePlanillero(nombreRaw);
    if (clean && !esNombrePlanilleroValido(clean)) {
      setToast("Ingresá nombre y apellido del entrenador.");
      return;
    }
    const existing = coachCatalog.find((c) => canonicalPersonKey(c) === canonicalPersonKey(clean));
    const finalName = existing || clean || null;
    commit((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === selected.id ? { ...t, entrenador_nombre: finalName } : t,
      ),
    }));
    if (finalName && !hasSamePerson(coachCatalog, finalName)) {
      setCoachCatalog((prev) => [...prev, finalName].sort((a, b) => a.localeCompare(b, "es")));
      try {
        await supabase
          .from("match_officials_catalog")
          .upsert(
            { rol: "entrenador", nombre: finalName },
            { onConflict: "rol,nombre", ignoreDuplicates: true },
          );
      } catch {
        // Ignorar si aún no existe la tabla de catálogo
      }
    }
    setCoachManual(false);
    setToast(
      finalName
        ? `Entrenador ${finalName} asignado a ${selected.nombre}.`
        : `Entrenador quitado de ${selected.nombre}.`,
    );
  };

  const eliminarEntrenadorCatalogo = async (nombre) => {
    const key = canonicalPersonKey(nombre);
    setCoachCatalog((prev) => prev.filter((c) => canonicalPersonKey(c) !== key));
    if (canonicalPersonKey(coachDraft) === key) {
      setCoachDraft("");
    }
    await deleteOfficialFromCatalog(supabase, { rol: "entrenador", nombre });
  };

  const players = selected
    ? db.players.filter((p) => p.equipo_id === selected.id).sort(porGenero)
    : [];
  const varones = players.filter((p) => p.sexo === "varon");
  const mujeres = players.filter((p) => p.sexo === "mujer");
  const sinSexo = players.filter((p) => p.sexo !== "varon" && p.sexo !== "mujer");

  const renderPlayerRow = (p, isLast) => (
    <div
      key={p.id}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: "11px 16px",
        borderBottom: isLast ? "none" : `1px solid ${LINE}`,
      }}
    >
      <div style={{ display: "flex", minWidth: 0, alignItems: "center", gap: 10 }}>
        <span
          className="font-mono-tech tabular-nums"
          style={{
            display: "flex",
            height: 28,
            width: 32,
            flexShrink: 0,
            alignItems: "center",
            justifyContent: "center",
            border: `1px solid ${LINE}`,
            background: INK,
            color: ACCENT_TEXT,
            fontSize: 12,
            fontWeight: 800,
          }}
        >
          {p.numero ?? "–"}
        </span>
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            fontWeight: 600,
          }}
        >
          {SEXO[p.sexo] ? (
            <span style={{ color: SEXO[p.sexo].color, marginRight: 5 }}>{SEXO[p.sexo].sim}</span>
          ) : (
            ""
          )}
          {verNombre(p.nombre)}
        </span>
      </div>
      {gestionaLiga && (
        <div style={{ display: "flex", flexShrink: 0, gap: 4 }}>
          <button
            type="button"
            onClick={() => {
              setEditingId(p.id);
              setForm({
                nombre: verNombre(p.nombre),
                numero: p.numero == null ? "" : String(p.numero),
                sexo: p.sexo || "",
              });
            }}
            aria-label="Editar"
            style={{
              padding: 8,
              background: "transparent",
              color: TEXT,
              border: "none",
              cursor: "pointer",
            }}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(p)}
            aria-label="Eliminar"
            style={{
              padding: 8,
              background: "transparent",
              border: "none",
              cursor: "pointer",
            }}
          >
            <Trash2 size={15} color={RED} />
          </button>
        </div>
      )}
    </div>
  );
  const resetForm = () => {
    setForm({ nombre: "", numero: "", sexo: "" });
    setEditingId(null);
    setError("");
  };

  const agregarEquipo = () => {
    if (!gestionaLiga) return;
    const nombre = nuevoEquipo.trim();
    if (!nombre) return;
    const id = uid("t");
    commit((prev) => ({ ...prev, teams: [...prev.teams, { id, nombre, liga_id: ligaId }] }));
    setNuevoEquipo("");
    setView({ name: "teams", teamId: id });
  };

  const borrarEquipo = (team) => {
    if (!gestionaLiga) return;
    commit((prev) => {
      const jugadores = prev.players.filter((p) => p.equipo_id === team.id).map((p) => p.id);
      const partidos = prev.matches
        .filter((m) => m.equipo_a_id === team.id || m.equipo_b_id === team.id)
        .map((m) => m.id);
      return {
        ...prev,
        teams: prev.teams.filter((t) => t.id !== team.id),
        players: prev.players.filter((p) => p.equipo_id !== team.id),
        matches: prev.matches.filter((m) => !partidos.includes(m.id)),
        stats: prev.stats.filter(
          (s) => !jugadores.includes(s.jugador_id) && !partidos.includes(s.partido_id),
        ),
      };
    });
    setDeleteTeam(null);
    setView({ name: "teams" });
  };

  const submit = () => {
    if (!selected || !canEdit) return;
    if (!form.nombre.trim()) {
      setError("Completá apellido y nombre.");
      return;
    }
    const rawNum = String(form.numero ?? "").trim();
    if (rawNum !== "" && !/^\d{1,3}$/.test(rawNum)) {
      setError("El número debe tener solo dígitos (ej: 00, 7, 12).");
      return;
    }
    const numero = rawNum === "" ? null : rawNum;
    const nombre = verNombre(form.nombre);
    if (editingId) {
      if (!gestionaLiga) {
        setToast("Solo el organizador o administrador puede modificar jugadores existentes.");
        resetForm();
        return;
      }
      commit((prev) => ({
        ...prev,
        players: prev.players.map((p) =>
          p.id === editingId ? { ...p, nombre, numero, sexo: form.sexo || null } : p,
        ),
      }));
    } else {
      commit((prev) => ({
        ...prev,
        players: [
          ...prev.players,
          { id: uid("p"), nombre, numero, sexo: form.sexo || null, equipo_id: selected.id },
        ],
      }));
      setToast(`Jugador ${nombre} agregado a ${selected.nombre}.`);
    }
    resetForm();
  };

  const removePlayer = (id) => {
    if (!gestionaLiga) return;
    commit((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== id),
      stats: prev.stats.filter((s) => s.jugador_id !== id),
    }));
    setDeleteTarget(null);
    if (editingId === id) resetForm();
  };

  return (
    <div>
      <BackBar
        onBack={() => (goBack ? goBack({ name: "home" }) : setView({ name: "home" }))}
        title={`Equipos · ${liga?.nombre || "Liga"}`}
      />

      <div style={{ marginBottom: 14, display: "flex", flexWrap: "wrap", gap: 6 }}>
        {equipos.map((t) => (
          <button
            type="button"
            key={t.id}
            onClick={() => {
              setView({ name: "teams", teamId: t.id });
              resetForm();
            }}
            className="font-mono-tech"
            style={{
              padding: "8px 14px",
              fontSize: 12,
              fontWeight: 700,
              textTransform: "uppercase",
              cursor: "pointer",
              background: selected?.id === t.id ? FLUOR : ELEVATED,
              color: selected?.id === t.id ? ON_FLUOR : MUTED,
              border: `1px solid ${LINE}`,
            }}
          >
            {t.nombre}
          </button>
        ))}
      </div>

      {gestionaLiga && (
        <div style={{ marginBottom: 20, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="text"
            value={nuevoEquipo}
            onChange={(e) => setNuevoEquipo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                agregarEquipo();
              }
            }}
            placeholder="Nombre del nuevo equipo"
            style={{ ...inputStyle, width: 250, minHeight: 44, fontSize: 16, padding: "8px 12px" }}
          />
          <button
            type="button"
            onClick={agregarEquipo}
            style={{ ...btnPrimary, minHeight: 44, display: "flex", alignItems: "center", gap: 6 }}
          >
            <Plus size={15} /> AGREGAR EQUIPO
          </button>
          {selected && (
            <button
              type="button"
              onClick={() => setDeleteTeam(selected)}
              className="font-mono-tech"
              style={{
                minHeight: 44,
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 14px",
                fontSize: 12,
                fontWeight: 700,
                textTransform: "uppercase",
                color: RED,
                background: "transparent",
                border: `1px solid ${LINE}`,
                cursor: "pointer",
              }}
            >
              <Trash2 size={15} /> BORRAR {selected.nombre}
            </button>
          )}
        </div>
      )}

      {!selected ? (
        <EmptyState
          text={
            gestionaLiga
              ? "Esta liga todavía no tiene equipos. Agregá el primero arriba."
              : "Esta liga todavía no tiene equipos cargados."
          }
        />
      ) : (
        <div
          style={{ display: "flex", flexDirection: "column", gap: 20 }}
          className="lg:flex-row lg:items-start"
        >
          <div style={{ ...cardStyle, flex: 1, minWidth: 0 }}>
            <div
              style={{
                borderBottom: `1px solid ${LINE}`,
                padding: "12px 16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h3
                className="font-display"
                style={{ fontSize: 17, fontWeight: 900, textTransform: "uppercase" }}
              >
                PLANTEL // {selected.nombre}
              </h3>
              <span className="font-mono-tech tabular-nums" style={{ fontSize: 11, color: MUTED }}>
                {players.length} JUGADORES
              </span>
            </div>
            <div
              style={{
                borderBottom: `1px solid ${LINE}`,
                padding: "10px 16px",
                background: ELEVATED,
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div className="font-mono-tech" style={{ fontSize: 11, color: MUTED }}>
                DT:{" "}
                <strong style={{ color: selected.entrenador_nombre ? TEXT : MUTED }}>
                  {selected.entrenador_nombre || "Sin entrenador asignado"}
                </strong>
              </div>
              {gestionaLiga && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 8,
                    flex: "1 1 280px",
                    maxWidth: 460,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 180 }}>
                    {coachCatalog.length > 0 && !coachManual ? (
                      <OfficialDropdown
                        value={
                          coachCatalog.find(
                            (c) => canonicalPersonKey(c) === canonicalPersonKey(coachDraft),
                          ) || ""
                        }
                        options={coachCatalog}
                        onSelect={(chosen) => {
                          setCoachDraft(chosen);
                          void guardarEntrenadorEquipo(chosen);
                        }}
                        onNewClick={() => {
                          setCoachManual(true);
                          setCoachDraft("");
                        }}
                        canDelete={gestionaLiga}
                        onDeleteOption={eliminarEntrenadorCatalogo}
                        placeholder="Elegir DT del equipo..."
                        ariaLabel="Elegir entrenador del equipo"
                      />
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <input
                          type="text"
                          value={coachDraft}
                          onChange={(e) => setCoachDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
                              e.preventDefault();
                              void guardarEntrenadorEquipo(coachDraft);
                            }
                          }}
                          placeholder="DT: Nombre y Apellido"
                          style={{ ...inputStyle, minHeight: 44, fontSize: 16 }}
                        />
                        {coachCatalog.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setCoachManual(false);
                              setCoachDraft(selected.entrenador_nombre || "");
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
                            Elegir de guardados ({coachCatalog.length})
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {(coachManual ||
                    coachCatalog.length === 0 ||
                    limpiarNombrePlanillero(coachDraft) !==
                      limpiarNombrePlanillero(selected.entrenador_nombre || "")) && (
                    <button
                      type="button"
                      onClick={() => void guardarEntrenadorEquipo(coachDraft)}
                      style={{
                        ...btnPrimary,
                        minHeight: 44,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <Check size={14} /> GUARDAR DT
                    </button>
                  )}
                </div>
              )}
            </div>
            {players.length === 0 ? (
              <div style={{ padding: 16 }}>
                <EmptyState text="Todavía no hay jugadores cargados para este equipo." />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: 1, background: LINE }}>
                <div style={{ background: ELEVATED }}>
                  <div
                    className="font-mono-tech"
                    style={{
                      padding: "9px 16px",
                      borderBottom: `1px solid ${LINE}`,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: "0.06em",
                      color: SEXO.varon.color,
                    }}
                  >
                    <span>{SEXO.varon.sim} VARONES</span>
                    <span className="tabular-nums" style={{ color: MUTED }}>
                      {varones.length}
                    </span>
                  </div>
                  {varones.length === 0 ? (
                    <p
                      className="font-mono-tech"
                      style={{ padding: "14px 16px", fontSize: 11, color: MUTED }}
                    >
                      Sin varones cargados.
                    </p>
                  ) : (
                    varones.map((p, i) => renderPlayerRow(p, i === varones.length - 1))
                  )}
                </div>

                <div style={{ background: ELEVATED }}>
                  <div
                    className="font-mono-tech"
                    style={{
                      padding: "9px 16px",
                      borderBottom: `1px solid ${LINE}`,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: "0.06em",
                      color: SEXO.mujer.color,
                    }}
                  >
                    <span>{SEXO.mujer.sim} MUJERES</span>
                    <span className="tabular-nums" style={{ color: MUTED }}>
                      {mujeres.length}
                    </span>
                  </div>
                  {mujeres.length === 0 ? (
                    <p
                      className="font-mono-tech"
                      style={{ padding: "14px 16px", fontSize: 11, color: MUTED }}
                    >
                      Sin mujeres cargadas.
                    </p>
                  ) : (
                    mujeres.map((p, i) => renderPlayerRow(p, i === mujeres.length - 1))
                  )}
                </div>

                {sinSexo.length > 0 && (
                  <div className="md:col-span-2" style={{ background: ELEVATED }}>
                    <div
                      className="font-mono-tech"
                      style={{
                        padding: "9px 16px",
                        borderBottom: `1px solid ${LINE}`,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: 11,
                        fontWeight: 800,
                        letterSpacing: "0.06em",
                        color: MUTED,
                      }}
                    >
                      <span>SIN SEXO ASIGNADO</span>
                      <span className="tabular-nums">{sinSexo.length}</span>
                    </div>
                    {sinSexo.map((p, i) => renderPlayerRow(p, i === sinSexo.length - 1))}
                  </div>
                )}
              </div>
            )}
          </div>

          {canEdit && (
            <div
              style={{ ...cardStyle, padding: 18, width: "100%" }}
              className="lg:w-80 lg:shrink-0"
            >
              <h3
                className="font-display"
                style={{
                  marginBottom: 6,
                  fontSize: 17,
                  fontWeight: 900,
                  textTransform: "uppercase",
                }}
              >
                {editingId && gestionaLiga ? "Editar jugador" : "Agregar jugador"}
              </h3>
              {!gestionaLiga && (
                <p
                  className="font-mono-tech"
                  style={{ marginBottom: 12, fontSize: 10, color: MUTED, lineHeight: 1.4 }}
                >
                  [PLANILLERO] ALTA HABILITADA PARA JUGADORES NUEVOS. EDICIÓN O BAJA SOLO POR
                  ORGANIZADOR.
                </p>
              )}
              <div style={{ marginBottom: 12 }}>
                <label style={labelStyle}>Apellido, Nombre</label>
                <input
                  type="text"
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                  style={inputStyle}
                  placeholder="Ej: Pérez, Juan"
                />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={labelStyle}>Número de camiseta (opcional)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  value={form.numero}
                  onChange={(e) => setForm((f) => ({ ...f, numero: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                  style={inputStyle}
                  placeholder="Ej: 00, 7"
                />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Sexo (para ataque y defensa)</label>
                <div style={{ display: "flex", gap: 8 }}>
                  {[
                    ["varon", "♂ Varón"],
                    ["mujer", "♀ Mujer"],
                  ].map(([k, t]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={form.sexo === k}
                      onClick={() => setForm((f) => ({ ...f, sexo: f.sexo === k ? "" : k }))}
                      className="font-mono-tech"
                      style={{
                        flex: 1,
                        minHeight: 40,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        border: form.sexo === k ? `1px solid ${ACCENT_LINE}` : `1px solid ${LINE}`,
                        background: form.sexo === k ? ELEVATED : INK,
                        color: form.sexo === k ? ACCENT_TEXT : MUTED,
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              {error && (
                <p
                  className="font-mono-tech"
                  style={{ marginBottom: 12, fontSize: 12, color: RED }}
                >
                  {error}
                </p>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={submit}
                  style={{
                    ...btnPrimary,
                    display: "flex",
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <Check size={15} /> {editingId && gestionaLiga ? "Guardar" : "Agregar"}
                </button>
                {editingId && gestionaLiga && (
                  <button
                    type="button"
                    onClick={resetForm}
                    style={{ ...btnGhost, padding: "10px 12px" }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {deleteTarget && gestionaLiga && (
        <Modal onClose={() => setDeleteTarget(null)}>
          <h3
            className="font-display"
            style={{ marginBottom: 8, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
          >
            ¿Eliminar jugador?
          </h3>
          <p style={{ marginBottom: 20, fontSize: 14, color: MUTED }}>
            Se eliminará a <strong style={{ color: TEXT }}>{verNombre(deleteTarget.nombre)}</strong>{" "}
            y sus estadísticas en todos los partidos.
          </p>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" onClick={() => setDeleteTarget(null)} style={btnGhost}>
              Cancelar
            </button>
            <button type="button" onClick={() => removePlayer(deleteTarget.id)} style={btnDanger}>
              Eliminar
            </button>
          </div>
        </Modal>
      )}

      {deleteTeam && gestionaLiga && (
        <Modal onClose={() => setDeleteTeam(null)}>
          <h3
            className="font-display"
            style={{ marginBottom: 8, fontSize: 20, fontWeight: 900, textTransform: "uppercase" }}
          >
            ¿Borrar equipo?
          </h3>
          <p style={{ marginBottom: 20, fontSize: 14, color: MUTED }}>
            Se eliminará <strong style={{ color: TEXT }}>{deleteTeam.nombre}</strong>, todos sus
            jugadores y los partidos donde participó.
          </p>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" onClick={() => setDeleteTeam(null)} style={btnGhost}>
              Cancelar
            </button>
            <button type="button" onClick={() => borrarEquipo(deleteTeam)} style={btnDanger}>
              Borrar equipo
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
