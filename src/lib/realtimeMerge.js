// Helpers puros para aplicar actualizaciones remotas (Realtime / polling)
// sin pisar filas que el usuario modificó localmente y todavía están pendientes de guardar.

const sonIguales = (a, b) => {
  if (a === b) return true;
  if (!a || !b) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if ((a[k] ?? null) !== (b[k] ?? null)) return false;
  }
  return true;
};

export function esFilaSucia(rowId, syncedList = [], pendingList = null) {
  if (!rowId || !Array.isArray(pendingList)) return false;
  const pend = pendingList.find((r) => r.id === rowId);
  const sync = (syncedList || []).find((r) => r.id === rowId);
  if (!pend && !sync) return false;
  if (!pend || !sync) return true;
  return !sonIguales(pend, sync);
}

export function upsertFila(list = [], row) {
  if (!row?.id) return list;
  const idx = list.findIndex((item) => item.id === row.id);
  if (idx === -1) return [...list, row];
  const next = [...list];
  next[idx] = { ...next[idx], ...row };
  return next;
}

export function patchFila(list = [], row) {
  if (!row?.id) return list;
  const idx = list.findIndex((item) => item.id === row.id);
  if (idx === -1) return list;
  const next = [...list];
  next[idx] = { ...next[idx], ...row };
  return next;
}
