// Texto y tipo de los eventos del minuto a minuto para una estadística.
// Al corregir (delta < 0) se registra una anulación en vez de borrar el evento
// original: la RLS de match_events no permite DELETE y así queda la trazabilidad.
const ETIQUETAS = {
  puntos: "GOL convertido",
  tiros: "Tiro fallado",
  asistencias: "Asistencia",
  rebotes: "Rebote capturado",
  robos: "Recuperación de balón",
  perdidas: "Pérdida de balón",
  free_pass: "Falta (Free pass)",
  penales: "Falta de penal",
  amarillas: "Tarjeta AMARILLA",
  rojas: "Tarjeta ROJA (Expulsión)",
};

export function eventoStat(field, delta) {
  const etiqueta = ETIQUETAS[field] || field;
  return {
    tipo: delta < 0 ? `${field.toUpperCase()}_ANULADO` : field.toUpperCase(),
    texto: delta < 0 ? `${etiqueta} — anulación` : etiqueta,
  };
}
