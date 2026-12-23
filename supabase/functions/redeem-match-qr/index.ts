// Edge Function `redeem-match-qr`: canjea un token QR de partido por una sesión efímera de Supabase Auth.
// Deploy: supabase functions deploy redeem-match-qr --no-verify-jwt
// Requiere SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
// Opcional: ALLOWED_ORIGINS (orígenes extra separados por coma).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

async function sha256Hex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const hashBuf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (origin && !isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: "Origen no permitido." }), {
      status: 403,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  const corsHeaders = buildCorsHeaders(origin);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método no permitido." }, 405);
  }

  try {
    const payload = await req.json().catch(() => ({}));
    const rawToken = String(payload?.token ?? "").trim();
    if (!/^[0-9a-f]{16,128}$/i.test(rawToken)) {
      return json({ error: "Token QR inválido." }, 400);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const tokenHash = await sha256Hex(rawToken);
    const { data: tokenRow, error: tokenErr } = await supabaseAdmin
      .from("match_access_tokens")
      .select("id, match_id, scope, mode, label, expires_at, revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (tokenErr || !tokenRow) {
      return json({ error: "El código QR no es válido." }, 404);
    }
    if (tokenRow.revoked_at) {
      return json({ error: "Este código QR fue revocado por el organizador." }, 403);
    }
    if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      return json({ error: "Este código QR ya venció." }, 403);
    }

    const { data: matchRow } = await supabaseAdmin
      .from("matches")
      .select("id, estado")
      .eq("id", tokenRow.match_id)
      .maybeSingle();

    if (!matchRow) {
      return json({ error: "Partido no encontrado." }, 404);
    }
    if (matchRow.estado === "finalizado") {
      return json({ error: "El partido ya está finalizado." }, 403);
    }

    const email = `qr-${tokenRow.id}@mesa.estadistik.local`;
    // Bcrypt / Auth limita contraseñas a <= 72 caracteres: usamos 24 caracteres seguros.
    const tempPassword = `Qr-${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}1`;
    const appMetadata = {
      qr_token_id: tokenRow.id,
      qr_match_id: tokenRow.match_id,
      qr_scope: tokenRow.scope,
      qr_mode: tokenRow.mode,
      qr_label: tokenRow.label || "",
      qr_expires_at: tokenRow.expires_at,
    };

    const { data: createdData, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      app_metadata: appMetadata,
      user_metadata: { qr_scope: tokenRow.scope, qr_match_id: tokenRow.match_id },
    });

    let userId = createdData?.user?.id || null;
    if (!userId) {
      // Si el usuario técnico ya existía (re-escaneo del mismo QR), obtenemos su ID.
      const { data: linkProbe, error: probeErr } = await supabaseAdmin.auth.admin.generateLink({
        type: "magiclink",
        email,
      });
      if (probeErr || !linkProbe?.user?.id) {
        console.error("[redeem-match-qr] createUser/probe:", createErr?.message, probeErr?.message);
        return json({ error: "No se pudo habilitar el acceso QR." }, 500);
      }
      userId = linkProbe.user.id;
    }

    // Siempre confirmamos el email y fijamos app_metadata vía updateUserById
    // porque createUser puede omitir email_confirm/app_metadata según versión de GoTrue.
    const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: tempPassword,
      email_confirm: true,
      app_metadata: appMetadata,
      user_metadata: { qr_scope: tokenRow.scope, qr_match_id: tokenRow.match_id },
    });
    if (updErr) {
      console.error("[redeem-match-qr] updateUserById:", updErr.message);
      return json({ error: "No se pudo actualizar la sesión QR." }, 500);
    }

    return json({
      ok: true,
      match_id: tokenRow.match_id,
      scope: tokenRow.scope,
      mode: tokenRow.mode,
      label: tokenRow.label,
      email,
      password: tempPassword,
    });
  } catch (err) {
    console.error("[redeem-match-qr] unexpected:", err);
    return json({ error: "No se pudo procesar el acceso QR." }, 500);
  }
});
