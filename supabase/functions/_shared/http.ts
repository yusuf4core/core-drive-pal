import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-app-language",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function secretKey(): string {
  // New API keys arrive as JSON ({"default": "sb_secret_..."}); older projects have the service role JWT.
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    const key = parsed["default"] ?? Object.values(parsed)[0];
    if (key) return key;
  }
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!legacy) throw new Error("No secret key available to the function.");
  return legacy;
}

/** Service-role client. Bypasses RLS: use only for work the caller is entitled to. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
}

/** The signed-in caller, checked against Supabase Auth, or null. */
export async function caller(req: Request): Promise<{ id: string; token: string } | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await adminClient().auth.getUser(token);
  return error || !data.user ? null : { id: data.user.id, token };
}

/** A client that acts as the caller, so RLS applies. */
export function userClient(token: string): SupabaseClient {
  const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  const publishable = keys ? (JSON.parse(keys) as Record<string, string>)["default"] : Deno.env.get("SUPABASE_ANON_KEY");
  return createClient(Deno.env.get("SUPABASE_URL")!, publishable!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

/** Every table that holds a user's rows, keyed by the column that names the owner. */
/** Every table holding a member's rows: [table, owner column, column to order an export by]. */
export const USER_TABLES: Array<[table: string, owner: string, order?: string, tiebreak?: string]> = [
  ["profiles", "id"], ["settings", "user_id"], ["notification_settings", "user_id"], ["consents", "user_id"], ["devices", "user_id"],
  ["food_logs", "user_id"], ["water_logs", "user_id"], ["saved_foods", "user_id"], ["saved_meals", "user_id"], ["sleep_logs", "user_id"], ["daily_progress", "user_id"], ["weigh_ins", "user_id"], ["calorie_adjustments", "user_id"], ["body_measurements", "user_id"], ["plan_checkins", "user_id"],
  ["plans", "user_id"], ["plan_sessions", "user_id"], ["plan_exercises", "user_id"], ["workouts", "user_id"], ["workout_sets", "user_id"], ["cardio_sessions", "user_id"],
  ["personal_records", "user_id"], ["session_feedback", "user_id"],
  ["custom_exercises", "user_id"], ["exercise_muscles", "user_id"], ["workout_templates", "user_id"],
  ["progress_photos", "user_id"], ["known_lifts", "user_id"], ["music_preferences", "user_id", "updated_at"],
  ["game_state", "user_id"], ["xp_events", "user_id"], ["user_badges", "user_id"], ["league_members", "user_id"], ["muscle_levels", "user_id", "updated_at"],
  ["friendships", "requester_id"], ["blocks", "user_id"], ["nudges", "user_id"], ["posts", "user_id"], ["post_photos", "user_id"], ["post_likes", "user_id"], ["post_comments", "user_id"], ["hidden_items", "user_id"], ["reports", "user_id"],
  ["group_members", "user_id", "joined_at"], ["group_invites", "from_id"], ["group_leader_awards", "user_id"],
  ["chat_members", "user_id", "joined_at", "chat_id"], ["messages", "user_id"], ["message_reactions", "user_id", "created_at", "message_id"],
  ["challenge_members", "user_id", "joined_at", "challenge_id"], ["one_on_ones", "challenger_id"], ["one_on_one_scores", "user_id", "updated_at", "one_on_one_id"], ["together_sessions", "host_id"], ["together_members", "user_id", "joined_at", "session_id"], ["together_invites", "user_id", "created_at", "session_id"], ["member_warnings", "user_id"], ["squad_suspensions", "user_id", "created_at", "user_id"],
  ["feedback", "user_id"], ["error_logs", "user_id"], ["bug_reports", "user_id"],
  ["health_connections", "user_id"], ["daily_health", "user_id"],
  ["ai_uses", "user_id"], ["coach_messages", "user_id"], ["route_uses", "user_id"],
  ["fuel_waitlist", "user_id"],
  ["share_links", "user_id"], ["share_link_attempts", "user_id"],
  // 4Core Plus: whether the member has it, from the store. Exported and deleted with the account like the rest.
  ["plus_entitlements", "user_id", "updated_at", "user_id"],
  ["plus_purchase_records", "user_id", "created_at", "id"],
  ["plus_events", "user_id", "event_at", "event_id"],
];
/** Server-only rows a member owns: deleted with the account, never exported (tokens, and the pushes sent to them). */
export const SERVER_ONLY_USER_TABLES: Array<[table: string, owner: string]> = [["health_tokens", "user_id"], ["oauth_states", "user_id"], ["push_messages", "user_id"]];
/** Buckets with a folder per member (<user id>/...). Progress photos are private and leave with the account. */
export const USER_BUCKETS = ["avatars", "progress-photos", "post-photos", "bug-screenshots"];
/**
 * Public share card pictures, named <link id>.jpg so no member's ID is ever in a public address. Not a folder per
 * member: found through share_links.image_path, deleted with the account and listed in Export my data.
 */
export const SHARE_CARD_BUCKET = "share-cards";
