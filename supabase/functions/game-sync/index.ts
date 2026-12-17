// POST with the user's access token. Recalculates the caller's XP, level, streak, freezes, badges, weekly league XP
// and muscle levels from their food, water, sleep and workout rows, using the rules in packages/core, and saves the
// result (supabase/functions/_shared/game-sync.ts). The request body is ignored: nothing the client sends can change
// the outcome.
import { runGameSync } from "../_shared/game-sync.ts";
import { adminClient, caller, corsHeaders, json } from "../_shared/http.ts";
import { t, speaks } from "../_shared/i18n.ts";

Deno.serve(speaks(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const me = await caller(req);
  if (!me) return json({ error: t("errors:server.signInProgress") }, 401);
  try {
    return json(await runGameSync(adminClient(), me.id));
  } catch (error) {
    console.error(error);
    return json({ error: t("errors:server.progressFailed") }, 500);
  }
}));
