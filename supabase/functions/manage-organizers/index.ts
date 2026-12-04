// Edge Function `manage-organizers` (crear, listar, resetear clave y borrar cuentas).
// Versionada tal cual está desplegada en Supabase, para poder auditarla y revisarla en el repo.
// Solo el admin (ADMIN_EMAIL) puede invocarla: valida el JWT contra Auth y compara el email.
// Deploy: supabase functions deploy manage-organizers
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
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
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

    if ((user.email ?? "").trim().toLowerCase() !== ADMIN_EMAIL) {
      return json(
        { error: "Acceso denegado: solo el administrador principal puede gestionar usuarios." },
        403,
      );
    }

    const payload = await req.json().catch(() => ({}));
    const action = payload?.action;

    // 1. LISTAR ORGANIZADORES
    if (action === "list") {
      const { data: orgRows, error: orgErr } = await supabaseAdmin
        .from("organizers")
        .select("user_id");
      if (orgErr) return json({ error: orgErr.message }, 400);

      const { data: usersData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      if (listErr) return json({ error: listErr.message }, 400);

      const usersById = new Map(usersData.users.map((u) => [u.id, u]));
      const organizers = (orgRows ?? []).map((row) => {
        const u = usersById.get(row.user_id);
        return {
          user_id: row.user_id,
          email: u?.email ?? "(usuario sin email)",
          created_at: u?.created_at ?? null,
          last_sign_in_at: u?.last_sign_in_at ?? null,
        };
      });

      return json({ organizers });
    }

    // 2. CREAR ORGANIZADOR (O HABILITAR UNO EXISTENTE)
    if (action === "create") {
      const email = String(payload?.email ?? "")
        .trim()
        .toLowerCase();
      const password = String(payload?.password ?? "");

      if (!email || !email.includes("@")) {
        return json({ error: "Ingresá un email válido." }, 400);
      }
      if (password.length < 6) {
        return json({ error: "La contraseña debe tener al menos 6 caracteres." }, 400);
      }

      let targetUserId: string | null = null;

      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (createErr) {
        if (/already been registered|already exists/i.test(createErr.message)) {
          const { data: listData } = await supabaseAdmin.auth.admin.listUsers({
            page: 1,
            perPage: 1000,
          });
          const existing = listData?.users.find((u) => (u.email ?? "").toLowerCase() === email);
          if (!existing) return json({ error: createErr.message }, 400);

          const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(existing.id, {
            password,
            email_confirm: true,
          });
          if (updErr) return json({ error: updErr.message }, 400);
          targetUserId = existing.id;
        } else {
          return json({ error: createErr.message }, 400);
        }
      } else {
        targetUserId = created.user.id;
      }

      const { error: insErr } = await supabaseAdmin
        .from("organizers")
        .upsert({ user_id: targetUserId }, { onConflict: "user_id" });
      if (insErr) return json({ error: insErr.message }, 400);

      return json({ ok: true, user_id: targetUserId, email });
    }

    // 3. CAMBIAR CONTRASEÑA DE UN ORGANIZADOR
    if (action === "reset_password") {
      const userId = String(payload?.user_id ?? "").trim();
      const password = String(payload?.password ?? "");
      if (!userId) return json({ error: "Falta user_id." }, 400);
      if (password.length < 6)
        return json({ error: "La contraseña debe tener al menos 6 caracteres." }, 400);

      const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password,
        email_confirm: true,
      });
      if (updErr) return json({ error: updErr.message }, 400);

      return json({ ok: true });
    }

    // 4. ELIMINAR ORGANIZADOR
    if (action === "delete") {
      const userId = String(payload?.user_id ?? "").trim();
      if (!userId) return json({ error: "Falta user_id." }, 400);
      if (userId === user.id) {
        return json({ error: "No podés eliminar tu propio usuario administrador." }, 400);
      }

      const { error: delOrgErr } = await supabaseAdmin
        .from("organizers")
        .delete()
        .eq("user_id", userId);
      if (delOrgErr) return json({ error: delOrgErr.message }, 400);

      await supabaseAdmin.auth.admin.deleteUser(userId);
      return json({ ok: true });
    }

    return json({ error: "Acción no reconocida." }, 400);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Error interno." }, 500);
  }
});
