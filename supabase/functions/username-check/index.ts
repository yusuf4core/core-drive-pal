// POST { username } -> { available, reason? }. Format, blocked words and reserved names come from packages/core.
import { checkUsernameRules } from "../../../packages/core/src/username.ts";
import { adminClient, caller, corsHeaders, json } from "../_shared/http.ts";
import { t, speaks } from "../_shared/i18n.ts";

Deno.serve(speaks(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const body = await req.json().catch(() => null) as { username?: unknown } | null;
  const username = typeof body?.username === "string" ? body.username.trim() : "";

  const rules = checkUsernameRules(username);
  if (!rules.ok) return json({ available: false, reason: rules.reason });

  // Signed-in callers may keep their own current name.
  const me = await caller(req);
  const { data, error } = await adminClient().rpc("username_available", { candidate: username, for_user: me?.id ?? null });
  if (error) return json({ error: t("errors:server.usernameCheckFailed") }, 500);
  return json(data ? { available: true } : { available: false, reason: t("errors:server.usernameTaken") });
}));
