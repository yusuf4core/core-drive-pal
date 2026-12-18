// Queues a test push for one member, for trying push on a preview build (the app's own button is in development builds
// only). push-send sends it within a minute to every phone signed in to that account.
//
// Usage: bun run push:test -- --email you@example.com
// Env: SUPABASE_URL, SUPABASE_SECRET_KEY.
import { createClient } from "@supabase/supabase-js";
import { env } from "./management";

const at = process.argv.indexOf("--email");
const email = at > -1 ? process.argv[at + 1]?.trim().toLowerCase() : undefined;
if (!email) throw new Error("Give the account: bun run push:test -- --email you@example.com");

const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
let id: string | undefined;
for (let page = 1; !id; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  id = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
  if (data.users.length < 1000) break;
}
if (!id) throw new Error(`No account with that email.`);

const { count } = await admin.from("devices").select("id", { count: "exact", head: true }).eq("user_id", id);
const { error } = await admin.from("notification_queue").insert({ user_id: id, kind: "test", payload: {} });
if (error) throw error;
console.log(count ? `Queued. It goes to ${count} phone${count === 1 ? "" : "s"} within a minute.` : "Queued, but no phone is registered for that account yet: sign in on the phone and allow notifications first.");
