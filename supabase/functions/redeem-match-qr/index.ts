// Edge Function `redeem-match-qr`: canjea un token QR de partido por una sesión efímera de Supabase Auth.
// Deploy: supabase functions deploy redeem-match-qr --no-verify-jwt
// Requiere SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function sha256Hex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const hashBuf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método no permitido." }, 405);
  }

  try {
    const payload = await req.json().catch(() => ({}));
    const rawToken = String(payload?.token ?? "").trim();
    if (rawToken.length < 16 || rawToken.length > 128) {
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
    const appMetadata = {
      qr_token_id: tokenRow.id,
      qr_match_id: tokenRow.match_id,
      qr_scope: tokenRow.scope,
      qr_mode: tokenRow.mode,
      qr_label: tokenRow.label || "",
      qr_expires_at: tokenRow.expires_at,
    };

    const { error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
      app_metadata: appMetadata,
      user_metadata: { qr_scope: tokenRow.scope, qr_match_id: tokenRow.match_id },
    });

    if (createErr) {
      // Si el usuario técnico ya existía (re-escaneo del mismo QR), aseguramos su metadata.
      const { data: linkProbe, error: probeErr } = await supabaseAdmin.auth.admin.generateLink({
        type: "magiclink",
        email,
      });
      if (probeErr || !linkProbe?.user?.id) {
        console.error("[redeem-match-qr] createUser/probe:", createErr.message, probeErr?.message);
        return json({ error: "No se pudo habilitar el acceso QR." }, 500);
      }
      await supabaseAdmin.auth.admin.updateUserById(linkProbe.user.id, {
        app_metadata: appMetadata,
      });
    }

    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    const hashedToken = linkData?.properties?.hashed_token;
    if (linkErr || !hashedToken) {
      console.error("[redeem-match-qr] generateLink:", linkErr?.message);
      return json({ error: "No se pudo generar la sesión QR." }, 500);
    }

    return json({
      ok: true,
      match_id: tokenRow.match_id,
      scope: tokenRow.scope,
      mode: tokenRow.mode,
      label: tokenRow.label,
      email,
      token_hash: hashedToken,
    });
  } catch (err) {
    console.error("[redeem-match-qr] unexpected:", err);
    return json({ error: "No se pudo procesar el acceso QR." }, 500);
  }
});
