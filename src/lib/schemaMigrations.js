// Extrae las columnas declaradas en las migraciones SQL de Supabase.
// No es un parser de SQL completo: alcanza para las migraciones del repo
// (create table y alter table ... add column).
const PALABRAS_DE_CONSTRAINT = new Set([
  "primary",
  "foreign",
  "unique",
  "check",
  "constraint",
  "exclude",
]);

function agregar(mapa, tabla, columna) {
  if (!mapa.has(tabla)) mapa.set(tabla, new Set());
  mapa.get(tabla).add(columna.toLowerCase());
}

export function columnasPorTabla(sql) {
  const mapa = new Map();

  // create table [if not exists] public.<tabla> ( ... );
  const createRe =
    /create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z_][a-z0-9_]*)\s*\(([\s\S]*?)\)\s*;/gi;
  let match;
  while ((match = createRe.exec(sql)) !== null) {
    const tabla = match[1].toLowerCase();
    for (const linea of match[2].split("\n")) {
      const texto = linea.trim();
      if (!texto || texto.startsWith("--")) continue;
      const primera = texto.split(/\s+/)[0].toLowerCase().replace(/"/g, "");
      if (PALABRAS_DE_CONSTRAINT.has(primera)) continue;
      const columna = texto.match(/^"?([a-z_][a-z0-9_]*)"?\s+/i);
      if (columna) agregar(mapa, tabla, columna[1]);
    }
  }

  // alter table [if exists] public.<tabla> add column [if not exists] <columna>
  const alterRe =
    /alter\s+table\s+(?:if\s+exists\s+)?public\.([a-z_][a-z0-9_]*)\s+add\s+column\s+(?:if\s+not\s+exists\s+)?"?([a-z_][a-z0-9_]*)"?/gi;
  while ((match = alterRe.exec(sql)) !== null) {
    agregar(mapa, match[1].toLowerCase(), match[2]);
  }

  return mapa;
}
