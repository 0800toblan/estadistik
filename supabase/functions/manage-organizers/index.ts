// Edge Function `manage-organizers` (crear, listar, resetear clave y borrar cuentas).
// Solo usuarios con rol = 'admin' en public.organizers pueden invocarla: valida el JWT contra Auth.
// Deploy: supabase functions deploy manage-organizers
// Requiere los secrets SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en el proyecto.
// Opcional: ALLOWED_ORIGINS (orígenes extra separados por coma).
//
// Reglas de email y contraseña: mismas que src/lib/userRules.js. Si cambian acá,
// actualizarlas también allá (la función no puede importar desde src/).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const MIN_PASSWORD_LENGTH = 12;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATIC_ALLOWED_ORIGINS = new Set([
  "https://estadistik.vercel.app",
  "https://korfball-planillas.vercel.app",
  ...(Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
]);

const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/(estadistik|korfball-planillas)(-[a-z0-9-]+)*\.vercel\.app$/,
  /^http:\/\/(localhost|127\.0\.0\.1):(5173|5174|5175)$/,
  /^http:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}):(5173|5174|5175)$/,
];

const isAllowedOrigin = (origin: string) =>
  STATIC_ALLOWED_ORIGINS.has(origin) || ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin));

const buildCorsHeaders = (origin: string | null): Record<string, string> => {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Vary"] = "Origin";
  }
  return headers;
};

const jsonWithCors = (body: unknown, status: number, corsHeaders: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

const normalizeEmail = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase();
const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const passwordError = (password: string) => {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "La contraseña debe combinar letras y números.";
  }
  return "";
};

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (origin && !isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: "Origen no permitido." }), {
      status: 403,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  const corsHeaders = buildCorsHeaders(origin);
  const json = (body: unknown, status = 200) => jsonWithCors(body, status, corsHeaders);

  // Los errores internos se registran en el log y no se devuelven crudos al cliente.
  const internalError = (context: string, error: { message?: string } | null) => {
    console.error(`[manage-organizers] ${context}:`, error?.message ?? error);
    return json({ error: "No se pudo completar la operación." }, 500);
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método no permitido." }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "No autenticado." }, 401);

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const {
      data: { user },
      error: userErr,
    } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !user) return json({ error: "Sesión inválida o vencida." }, 401);

    if (user.app_metadata?.qr_match_id) {
      return json({ error: "Las sesiones QR no pueden gestionar cuentas." }, 403);
    }

    const { data: callerOrg, error: callerErr } = await supabaseAdmin
      .from("organizers")
      .select("rol")
      .eq("user_id", user.id)
      .maybeSingle();

    if (callerErr || String(callerOrg?.rol ?? "").toLowerCase() !== "admin") {
      return json(
        { error: "Acceso denegado: solo el administrador principal puede gestionar usuarios." },
        403,
      );
    }

    const payload = await req.json().catch(() => ({}));
    const action = payload?.action;

    // 1. LISTAR ORGANIZADORES Y PLANILLEROS
    if (action === "list") {
      const { data: orgRows, error: orgErr } = await supabaseAdmin
        .from("organizers")
        .select("user_id, rol");
      if (orgErr) return internalError("list organizers", orgErr);

      const allUsers = [];
      const perPage = 1000;
      for (let page = 1; ; page++) {
        const { data: usersData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
          page,
          perPage,
        });
        if (listErr) return internalError("list users", listErr);
        const batch = usersData?.users ?? [];
        allUsers.push(...batch);
        if (batch.length < perPage) break;
      }

      const usersById = new Map(allUsers.map((u) => [u.id, u]));
      const organizers = (orgRows ?? []).map((row) => {
        const u = usersById.get(row.user_id);
        return {
          user_id: row.user_id,
          rol: row.rol || "planillero",
          email: u?.email ?? "(usuario sin email)",
          created_at: u?.created_at ?? null,
          last_sign_in_at: u?.last_sign_in_at ?? null,
        };
      });

      return json({ organizers });
    }

    // 2. CREAR USUARIO (solo planillero u organizador; nunca admin por API)
    if (action === "create") {
      const email = normalizeEmail(payload?.email);
      const password = String(payload?.password ?? "");
      const rol = payload?.rol === "organizador" ? "organizador" : "planillero";

      if (!isValidEmail(email)) {
        return json({ error: "Ingresá un email válido." }, 400);
      }
      const passErr = passwordError(password);
      if (passErr) return json({ error: passErr }, 400);

      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (createErr) {
        if (/already been registered|already exists/i.test(createErr.message)) {
          return json(
            {
              error:
                "Ya existe una cuenta con ese email. Usá «Cambiar contraseña» si querés actualizarla.",
            },
            409,
          );
        }
        return internalError("createUser", createErr);
      }

      const userId = created.user.id;
      const { error: insErr } = await supabaseAdmin
        .from("organizers")
        .upsert({ user_id: userId, rol }, { onConflict: "user_id" });
      if (insErr) {
        // No dejar una cuenta de Auth huérfana si falla la fila de organizers.
        const { error: rollbackErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
        if (rollbackErr)
          console.error("[manage-organizers] rollback deleteUser:", rollbackErr.message);
        return internalError("upsert organizers", insErr);
      }

      return json({ ok: true, user_id: userId, email, rol });
    }

    // 3. CAMBIAR CONTRASEÑA DE UN ORGANIZADOR O PLANILLERO
    if (action === "reset_password") {
      const userId = String(payload?.user_id ?? "").trim();
      const password = String(payload?.password ?? "");
      if (!UUID_RE.test(userId)) return json({ error: "Falta user_id válido." }, 400);
      const passErr = passwordError(password);
      if (passErr) return json({ error: passErr }, 400);

      const { data: org, error: orgErr } = await supabaseAdmin
        .from("organizers")
        .select("user_id, rol")
        .eq("user_id", userId)
        .maybeSingle();
      if (orgErr) return internalError("select organizers", orgErr);
      if (!org) return json({ error: "Ese usuario no es organizador ni planillero." }, 404);
      if (String(org.rol ?? "").toLowerCase() === "admin") {
        return json({ error: "No se puede resetear la clave de una cuenta admin por API." }, 403);
      }

      const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password,
        email_confirm: true,
      });
      if (updErr) return internalError("updateUserById", updErr);

      return json({ ok: true });
    }

    // 4. ELIMINAR USUARIO
    if (action === "delete") {
      const userId = String(payload?.user_id ?? "").trim();
      if (!UUID_RE.test(userId)) return json({ error: "Falta user_id válido." }, 400);
      if (userId === user.id) {
        return json({ error: "No podés eliminar tu propio usuario administrador." }, 400);
      }

      const { data: org, error: orgErr } = await supabaseAdmin
        .from("organizers")
        .select("user_id, rol")
        .eq("user_id", userId)
        .maybeSingle();
      if (orgErr) return internalError("select organizers", orgErr);
      if (!org) return json({ error: "Ese usuario no es organizador ni planillero." }, 404);
      if (String(org.rol ?? "").toLowerCase() === "admin") {
        return json({ error: "No se puede eliminar una cuenta admin por API." }, 403);
      }

      // El FK organizers.user_id -> auth.users(id) on delete cascade limpia la fila.
      const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (delErr) return internalError("deleteUser", delErr);

      return json({ ok: true });
    }

    return json({ error: "Acción no reconocida." }, 400);
  } catch (err) {
    console.error("[manage-organizers] error inesperado:", err);
    return json({ error: "Error interno." }, 500);
  }
});
