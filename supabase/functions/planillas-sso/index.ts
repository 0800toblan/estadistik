// Edge Function `planillas-sso`: genera un token OTP de un solo uso para autenticar
// a organizadores y administradores en `korfball-planillas` sin pedir login de nuevo.
// Deploy: supabase functions deploy planillas-sso --no-verify-jwt
// Requiere los secrets SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en el proyecto.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ADMIN_EMAIL = "toblanqui@outlook.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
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

Deno.serve(async (req) => {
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
    if (userErr || !user || !user.email) {
      return json({ error: "Sesión inválida o vencida." }, 401);
    }

    if (user.app_metadata?.qr_match_id) {
      return json({ error: "Las sesiones QR no tienen acceso a firmas de organizador." }, 403);
    }

    const isAdmin = normalizeEmail(user.email) === ADMIN_EMAIL;
    if (!isAdmin) {
      const { data: orgRow, error: orgErr } = await supabaseAdmin
        .from("organizers")
        .select("rol")
        .eq("user_id", user.id)
        .maybeSingle();

      const rol = String(orgRow?.rol || "").toLowerCase();
      if (orgErr || (rol !== "organizador" && rol !== "admin")) {
        return json({ error: "Acceso denegado: solo organizadores y administradores." }, 403);
      }
    }

    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email: user.email,
    });

    const tokenHash = linkData?.properties?.hashed_token;
    if (linkErr || !tokenHash) {
      console.error("[planillas-sso] generateLink error:", linkErr?.message ?? linkErr);
      return json({ error: "No se pudo generar el acceso directo a firmas." }, 500);
    }

    return json({ token_hash: tokenHash });
  } catch (err) {
    console.error("[planillas-sso] unexpected error:", err);
    return json({ error: "Error interno al generar acceso a firmas." }, 500);
  }
});
