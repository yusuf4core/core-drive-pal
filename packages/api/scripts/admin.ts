// Adds or removes a moderation admin: someone who can open the moderation queue in the app (Settings, Moderation).
// Admins are only ever added here, with the secret key. Nobody can make themselves one from the app.
//
// Usage: bun run admin -- --add someone@example.com
//        bun run admin -- --remove someone@example.com
//        bun run admin -- --list
//        bun run admin -- --test-alert   says which moderation secrets the squad function sees (never their values)
//                                        and sends one test alert email to MODERATION_ALERT_EMAIL
// Env: SUPABASE_URL, SUPABASE_SECRET_KEY.
import { createClient } from "@supabase/supabase-js";
import { env } from "./management";

const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

async function userByEmail(email: string) {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const found = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (found) return found;
    if (data.users.length < 200) return null;
  }
}

const [flag, email] = process.argv.slice(2).filter((a) => a !== "--");
if (flag === "--list") {
  const { data, error } = await admin.from("admins").select("user_id, created_at");
  if (error) throw error;
  for (const row of data) {
    const { data: u } = await admin.auth.admin.getUserById(row.user_id);
    console.log(`${u.user?.email ?? row.user_id}  since ${row.created_at.slice(0, 10)}`);
  }
  if (!data.length) console.log("No admins yet.");
} else if ((flag === "--add" || flag === "--remove") && email) {
  const user = await userByEmail(email);
  if (!user) throw new Error("No account with that email.");
  const result = flag === "--add" ? await admin.from("admins").upsert({ user_id: user.id }) : await admin.from("admins").delete().eq("user_id", user.id);
  if (result.error) throw result.error;
  console.log(flag === "--add" ? "Added. They see Moderation in Settings after reopening the app." : "Removed.");
} else if (flag === "--test-alert") {
  // A throwaway admin, signed in like the app, so the squad function checks its admin rule as it would for anyone.
  const email = `alert-test-${Date.now().toString(36)}@example.com`;
  const password = `At-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { first_name: "Setup check", date_of_birth: "1990-01-01" } });
  if (error) throw error;
  try {
    await admin.from("admins").insert({ user_id: data.user.id });
    const app = createClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
    const signedIn = await app.auth.signInWithPassword({ email, password });
    if (signedIn.error) throw signedIn.error;
    const res = await app.functions.invoke("squad", { body: { action: "moderation-setup", send: true } });
    if (res.error) throw res.error;
    const r = res.data as { openAiKey: boolean; resendKey: boolean; alertEmail: boolean; sent: boolean };
    const seen = (b: boolean) => (b ? "set" : "MISSING");
    console.log(`OPENAI_API_KEY ${seen(r.openAiKey)}\nRESEND_API_KEY ${seen(r.resendKey)}\nMODERATION_ALERT_EMAIL ${seen(r.alertEmail)}`);
    console.log(r.sent ? "Test alert sent. Check the moderation inbox." : "Test alert not sent. See the squad function's logs.");
  } finally {
    await admin.auth.admin.deleteUser(data.user.id);
  }
} else {
  console.log("Usage: bun run admin -- --add <email> | --remove <email> | --list | --test-alert");
  process.exit(1);
}
