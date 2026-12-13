// Starts Strava's webhook subscription: Strava then tells the connections function about every new, changed or deleted
// activity, and when an athlete removes 4Core. One subscription per Strava app; running it again says it exists.
// strava-subscribe is admin-only, so this makes a throwaway admin, calls it signed in as them, and deletes them.
// The client secret stays in Supabase secrets: only the function sends it to Strava.
//
// Usage: bun run strava:webhook
// Env: SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY.
import { createClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { env } from "./management";

const url = env("SUPABASE_URL");
const service = createClient(url, env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const email = `strava-webhook-${crypto.randomUUID().slice(0, 8)}@example.com`;
const password = crypto.randomUUID() + crypto.randomUUID();

const made = await service.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  app_metadata: TEST_DATA,
  user_metadata: { first_name: "Webhook", date_of_birth: "1990-01-01" },
});
if (made.error || !made.data.user) throw made.error ?? new Error("Could not make the throwaway admin.");
const id = made.data.user.id;
try {
  const added = await service.from("admins").insert({ user_id: id });
  if (added.error) throw added.error;
  const client = createClient(url, env("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  const { data, error } = await client.functions.invoke("connections", { body: { action: "strava-subscribe" } });
  if (error) {
    const body = await (error as { context?: Response }).context?.text?.().catch(() => "");
    throw new Error(`connections said: ${body || error.message}`);
  }
  if (data?.id) console.log(`Subscribed. Strava subscription id ${data.id}.`);
  else if (/already exists/i.test(String(data?.error))) console.log("Already subscribed: Strava allows one subscription per app.");
  else throw new Error(`Strava said: ${data?.error ?? JSON.stringify(data)}`);
} finally {
  await service.from("admins").delete().eq("user_id", id);
  await service.auth.admin.deleteUser(id);
}
