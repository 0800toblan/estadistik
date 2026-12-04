// Reglas de alta y cambio de clave de usuarios.
// El Edge Function manage-organizers repite estas mismas reglas porque no puede
// importar desde src/: si cambian acá, actualizar también
// supabase/functions/manage-organizers/index.ts.
export const MIN_PASSWORD_LENGTH = 12;

export const normalizeEmail = (email) =>
  String(email ?? "")
    .trim()
    .toLowerCase();

export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));

export const passwordError = (password) => {
  const value = String(password ?? "");
  if (value.length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return "La contraseña debe combinar letras y números.";
  }
  return "";
};
