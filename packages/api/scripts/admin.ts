// Adds or removes a moderation admin: someone who can open the moderation queue in the app (Settings, Moderation).
// Admins are only ever added here, with the secret key. Nobody can make themselves one from the app.
//
// Usage: bun run admin -- --add someone@example.com
//        bun run admin -- --remove someone@example.com
//        bun run admin -- --list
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
} else {
  console.log("Usage: bun run admin -- --add <email> | --remove <email> | --list");
  process.exit(1);
}
