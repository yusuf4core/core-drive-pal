// Live check of Google sign-in on the back end. Each user made here is deleted after.
//
// 1. A Google account starts with no profile (it has no date of birth), and start_profile makes one from onboarding
//    answers: under-16 refused, once only.
// 2. With GOOGLE_ID_TOKEN set (a real Google ID token, see apps/mobile/GOOGLE_SIGN_IN.md): a password account with the
//    token's email, then a Google sign-in, is one account with both identities. No second account is made.
//
// Usage: bun packages/api/tests/social-sign-in.ts
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, optional GOOGLE_ID_TOKEN.
import { createClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { createFourCoreClient, hasProfile, signInWithIdToken, startProfile } from "../src/index";

const url = need("SUPABASE_URL");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const client = () => createFourCoreClient(url, need("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const run = Date.now().toString(36);
const results: Array<[string, boolean, string | undefined]> = [];
const check = (name: string, pass: boolean, detail?: unknown) => results.push([name, pass, detail === undefined ? undefined : JSON.stringify(detail)]);
const made: string[] = [];

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

try {
  // 1. A provider account with no date of birth: no profile until start_profile.
  const email = `social-${run}@example.com`;
  const password = `So-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { ...TEST_DATA, provider: "google" }, user_metadata: { full_name: "Sam Test" } });
  check("a Google account without a date of birth can be made", !error && !!data.user, error?.message);
  if (data.user) {
    made.push(data.user.id);
    const db = client();
    const { error: e } = await db.auth.signInWithPassword({ email, password });
    if (e) throw e;
    check("it starts with no profile", (await hasProfile(db)) === false);
    const young = new Date();
    young.setFullYear(young.getFullYear() - 15);
    const refused = await startProfile(db, { dateOfBirth: young.toISOString().slice(0, 10), firstName: "Sam", marketingConsent: false }).then(() => false, (err: Error) => /16 or over/.test(err.message));
    check("start_profile refuses under 16", refused);
    check("start_profile makes the profile", (await startProfile(db, { dateOfBirth: "2000-02-02", firstName: "Sam", marketingConsent: true })) === true);
    check("only once", (await startProfile(db, { dateOfBirth: "1990-01-01", firstName: "Other", marketingConsent: false })) === false);
    const { data: p } = await admin.from("profiles").select("first_name, date_of_birth").eq("id", data.user.id).single();
    check("profile holds the answers", p?.first_name === "Sam" && p?.date_of_birth === "2000-02-02", p);
    const rows = await Promise.all(["settings", "notification_settings", "game_state"].map(async (t) => (await admin.from(t).select("user_id").eq("user_id", data.user.id)).data?.length ?? 0));
    check("default rows made", rows.every((n) => n === 1), rows);
    const { data: n } = await admin.from("notification_settings").select("offers").eq("user_id", data.user.id).single();
    check("marketing answer kept", n?.offers === true, n);
  }

  // An email sign-up without a date of birth still fails, as before.
  const { error: noDob } = await admin.auth.admin.createUser({ email: `nodob-${run}@example.com`, password, email_confirm: true, app_metadata: TEST_DATA });
  check("an email sign-up still needs a date of birth", !!noDob, noDob?.message);

  // 2. Linking, with a real Google ID token.
  const token = process.env["GOOGLE_ID_TOKEN"];
  if (!token) console.log("SKIP linking: set GOOGLE_ID_TOKEN to check a Google sign-in links to a password account.");
  else {
    const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as { email?: string; email_verified?: boolean };
    if (!claims.email) throw new Error("The token has no email.");
    const { data: pw, error: pwError } = await admin.auth.admin.createUser({ email: claims.email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Link", date_of_birth: "1995-05-05" } });
    if (pwError) throw new Error(`Could not make the password account (is ${claims.email} already a member?): ${pwError.message}`);
    made.push(pw.user.id);
    const db = client();
    const signedIn = await signInWithIdToken(db, "google", token);
    check("Google sign-in lands in the password account", signedIn.id === pw.user.id, { google: signedIn.id, password: pw.user.id });
    const { data: user } = await admin.auth.admin.getUserById(pw.user.id);
    const providers = (user.user?.identities ?? []).map((i) => i.provider).sort();
    check("the account has both identities", JSON.stringify(providers) === JSON.stringify(["email", "google"]), providers);
    check("its profile is kept", await hasProfile(db));
    const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
    check("no second account for that email", (list.users ?? []).filter((u) => u.email?.toLowerCase() === claims.email!.toLowerCase()).length === 1);
  }
} catch (error) {
  check("run", false, error instanceof Error ? error.message : error);
} finally {
  for (const id of made) await admin.auth.admin.deleteUser(id);
}

for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass || !detail ? "" : `: ${detail}`}`);
if (results.some(([, pass]) => !pass)) process.exit(1);
