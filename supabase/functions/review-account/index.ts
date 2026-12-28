// Supabase Edge Function: review-account
// Delegates privileged account review to the PostgreSQL SECURITY DEFINER RPC
// using the caller's JWT (never bypassing RLS with service_role for authorization).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_DECISIONS = new Set([
  "approved",
  "rejected",
  "suspended",
  "reactivated",
  "deactivated",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnonKey) {
    return new Response(JSON.stringify({ error: "Server configuration error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: { targetUserId?: string; decision?: string; reason?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!body.targetUserId || !UUID_REGEX.test(body.targetUserId)) {
    return new Response(JSON.stringify({ error: "Invalid targetUserId" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!body.decision || !ALLOWED_DECISIONS.has(body.decision)) {
    return new Response(JSON.stringify({ error: "Invalid decision" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data, error } = await supabase.rpc("review_user_account", {
    p_target_user_id: body.targetUserId,
    p_decision: body.decision,
    p_reason: body.reason ?? null,
  });

  if (error) {
    const status = error.code === "42501" ? 403 : 400;
    return new Response(JSON.stringify({ error: error.message, code: error.code }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ profile: data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
