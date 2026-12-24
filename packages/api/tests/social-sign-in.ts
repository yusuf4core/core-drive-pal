// Live check of Google sign-in on the back end. Each user made here is deleted after.
//
// 1. A Google account starts with no profile (it has no date of birth), and start_profile makes one from onboarding
//    answers: under-16 refused, once only. One that tapped Sign in first is kept, signed in, until onboarding finishes
//    it, and can delete itself with no profile (under 16, or they stop onboarding).
// 2. With GOOGLE_ID_TOKEN set (a real Google ID token, see apps/mobile/GOOGLE_SIGN_IN.md): a password account with the
//    token's email, then a Google sign-in, is one account with both identities. No second account is made.
// 3. Sign in with Apple, with Apple off: a token is refused in words the app explains. On the local stack only
//    (bun run local:test -- social-sign-in, with functions:local-stack running): apple-return hands Apple's answer to
//    the app and nothing else, and delete-account revokes Apple's token through the fake Apple test accounts get:
//    swapped and revoked, another Apple ID (with or without an account) refused with nothing made, linked or touched,
//    and the account deleted whatever Apple says.
// 4. On the local stack: changing email with Secure email change on needs both addresses' codes, and is done only
//    after the second (afterEmailChangeCode in core).
//
// Usage: bun packages/api/tests/social-sign-in.ts
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, optional GOOGLE_ID_TOKEN.
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { APPLE_APP_RETURN, APPLE_RETURN_FUNCTION } from "@4core/core/apple-web";
import { socialSignInError } from "@4core/core/social-sign-in";
import { afterEmailChangeCode, emailChangeCodeAddress } from "@4core/core/email-change";
import { createFourCoreClient, deleteMyAccount, getProfile, hasProfile, NoProfileError, signInWithIdToken, startProfile, UnderAgeError, verifyEmailChangeCode } from "../src/index";
import { isLocalUrl } from "../scripts/local-guard";
import { functionsFetch, functionsLocal } from "./local-functions";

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
  // 1. A provider account with no date of birth: no profile until start_profile, and it stays signed in meanwhile.
  const password = `So-${run}-${crypto.randomUUID()}`;
  const email = `social-${run}@example.com`;
  const data = await providerAccount(email);
  check("a Google account without a date of birth can be made", !!data.user);
  if (data.user) {
    const db = client();
    const { error: e } = await db.auth.signInWithPassword({ email, password });
    if (e) throw e;
    check("it starts with no profile", (await hasProfile(db)) === false);
    const { data: still } = await db.auth.getUser();
    check("it stays signed in without one", still.user?.id === data.user.id);
    // The app routes on this error to finish the profile in onboarding.
    check("getProfile says it has no profile", await getProfile(db).then(() => false, (err: unknown) => err instanceof NoProfileError));
    const young = new Date();
    young.setFullYear(young.getFullYear() - 15);
    const refused = await startProfile(db, { dateOfBirth: young.toISOString().slice(0, 10), firstName: "Sam", marketingConsent: false }).then(() => false, (err: unknown) => err instanceof UnderAgeError);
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

  // Under 16, or onboarding stopped: the account deletes itself, with no profile.
  const leaving = await providerAccount(`social-stop-${run}@example.com`);
  if (leaving.user) {
    const db = client();
    const { error: e } = await db.auth.signInWithPassword({ email: `social-stop-${run}@example.com`, password });
    if (e) throw e;
    await deleteMyAccount(db);
    const { data: gone } = await admin.auth.admin.getUserById(leaving.user.id);
    check("a new account with no profile can delete itself", !gone.user);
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

  // 3. Sign in with Apple, as far as a back end without Apple's servers allows. Apple is off here (as on the live
  //    project until the owner switches it on), so a token is refused with words the app turns into "Apple sign-in
  //    isn't switched on yet".
  const apple = client();
  // Shaped like Apple's (issuer appleid.apple.com), unsigned: Supabase stops at the provider being off.
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const appleShaped = [part({ alg: "RS256", kid: "test" }), part({ iss: "https://appleid.apple.com", aud: "com.fourcorenutrition.app", sub: "001.test", exp: Math.floor(Date.now() / 1000) + 600 }), "sig"].join(".");
  const refusedApple = await signInWithIdToken(apple, "apple", appleShaped).then(() => null, (err: unknown) => err);
  check("Apple: a token is refused while Apple is off", refusedApple instanceof Error, refusedApple instanceof Error ? refusedApple.message : refusedApple);
  check("Apple: the app says Apple sign-in isn't switched on", socialSignInError(refusedApple, "apple") === "Apple sign-in isn’t switched on yet.", refusedApple instanceof Error ? refusedApple.message : refusedApple);

  // Apple on Android returns through apple-return, not through Supabase Auth: Apple's form post becomes a redirect to
  // the app carrying only the state, code, ID token and first name. Nothing is signed in or stored on the way.
  if (!functionsLocal) console.log("SKIP apple-return: runs against functions served on this machine (bun run local:test -- social-sign-in).");
  else {
    const state = "s".repeat(32);
    const post = (body: string, type = "application/x-www-form-urlencoded") => functionsFetch(`${url}/functions/v1/${APPLE_RETURN_FUNCTION}`, { method: "POST", headers: { "Content-Type": type }, body, redirect: "manual" });
    const usersBefore = (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.length;
    const back = await post(new URLSearchParams({ state, code: "c.1", id_token: "a.b.c", user: JSON.stringify({ name: { firstName: "Sam" }, email: "sam@privaterelay.appleid.com" }) }).toString());
    const to = back.headers.get("Location") ?? "";
    check("apple-return: hands Apple's answer to the app, and nothing else", back.status === 303 && to === `${APPLE_APP_RETURN}?state=${state}&code=c.1&id_token=a.b.c&given_name=Sam`, { status: back.status, to });
    check("apple-return: never cached", back.headers.get("Cache-Control") === "no-store");
    check("apple-return: a cancel goes back as a cancel", (await post(`state=${state}&error=user_cancelled_authorize`)).headers.get("Location") === `${APPLE_APP_RETURN}?state=${state}&error=user_cancelled_authorize`);
    check("apple-return: refuses anything but Apple's form post", (await functionsFetch(`${url}/functions/v1/${APPLE_RETURN_FUNCTION}`, { redirect: "manual" })).status === 405 && (await post("{}", "application/json")).status === 415 && (await post("x=" + "y".repeat(30_000))).status === 413);
    const steer = await post(new URLSearchParams({ state, code: "c.1", id_token: "a.b.c", redirect_uri: "https://evil.example/a", return_to: "https://evil.example/b", Location: "https://evil.example/c", redirect_to: "https://evil.example/d" }).toString());
    check("apple-return: no form field can choose where the tokens go", steer.headers.get("Location") === `${APPLE_APP_RETURN}?state=${state}&code=c.1&id_token=a.b.c`, steer.headers.get("Location"));
    check("apple-return: makes no account", (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.length === usersBefore);
  }

  // 4. Changing email, codes only, with Secure email change on (double_confirm_changes in supabase/config.jsonc, the
  //    Supabase default): codes go to both addresses, a correct first code changes nothing yet, and the email changes
  //    once the current address's code is in too. Local stack only: it reads the codes through the admin API.
  if (!isLocalUrl(url)) console.log("SKIP email change: runs on the local stack only (bun run local:test -- social-sign-in).");
  else {
    const from = `change-old-${run}@example.com`;
    const to = `change-new-${run}@example.com`;
    const { data: u, error } = await admin.auth.admin.createUser({ email: from, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Sam", date_of_birth: "1995-05-05" } });
    if (error || !u.user) throw new Error(`Could not make the email-change member: ${error?.message}`);
    made.push(u.user.id);
    const db = client();
    const { error: signInError } = await db.auth.signInWithPassword({ email: from, password });
    if (signInError) throw signInError;
    const { error: askError } = await db.auth.updateUser({ email: to });
    check("email change: asking sends the codes", !askError, askError?.message);
    // The emails' codes are not readable here, so fresh ones are made for each address through the admin API (each
    // replaces only its own address's code), and checked as the app checks them.
    const { data: current, error: e1 } = await admin.auth.admin.generateLink({ type: "email_change_current", email: from, newEmail: to });
    const { data: fresh, error: e2 } = await admin.auth.admin.generateLink({ type: "email_change_new", email: from, newEmail: to });
    if (e1 || e2) throw new Error(`Could not make the email-change codes: ${(e1 ?? e2)?.message}`);
    const wrong = await verifyEmailChangeCode(db, to, "000000").then(() => false, () => true);
    check("email change: a wrong code is refused", wrong);
    const first = await verifyEmailChangeCode(db, emailChangeCodeAddress("new-code", { current: from, newEmail: to }), fresh.properties.email_otp);
    check("email change: the new address's code alone changes nothing, so the app asks the current address next", afterEmailChangeCode({ step: "new-code", emailNow: first.emailNow, newEmail: to }) === "old-code" && first.emailNow === from, first);
    const { data: half } = await admin.auth.admin.getUserById(u.user.id);
    check("email change: the account still has the old email", half.user?.email === from, half.user?.email);
    const second = await verifyEmailChangeCode(db, emailChangeCodeAddress("old-code", { current: from, newEmail: to }), current.properties.email_otp);
    check("email change: the current address's code finishes it, and only then is it done", afterEmailChangeCode({ step: "old-code", emailNow: second.emailNow, newEmail: to }) === "done", second);
    const { data: done } = await admin.auth.admin.getUserById(u.user.id);
    check("email change: the account has the new email", done.user?.email === to, done.user?.email);
  }

  // Revoking Apple's token on deletion, through delete-account with the fake Apple test accounts get (no Apple account
  // needed). The Apple identity is written straight into auth.identities, which only the local stack allows.
  const dbUrl = process.env["SUPABASE_DB_URL"] ?? "";
  if (!isLocalUrl(url) || !dbUrl || !isLocalUrl(dbUrl.replace(/^postgres(ql)?:/, "http:"))) console.log("SKIP Apple revoke on deletion: runs on the local stack only (bun run local:test -- social-sign-in).");
  else {
    const sql = new Bun.SQL(dbUrl);
    try {
      const deleting = async (label: string, appleSub: string | null, body: Record<string, unknown>) => {
        const email = `apple-${label}-${run}@example.com`;
        const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Sam", date_of_birth: "1995-05-05" } });
        if (error || !u.user) throw new Error(`Could not make ${label}: ${error?.message}`);
        made.push(u.user.id);
        if (appleSub) await sql`insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at) values (${appleSub}, ${u.user.id}, jsonb_build_object('sub', ${appleSub}::text, 'email', ${email}::text), 'apple', now(), now())`;
        const db = createFourCoreClient(url, need("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: functionsFetch } });
        const { error: e } = await db.auth.signInWithPassword({ email, password });
        if (e) throw e;
        const { data: res, error: fnError } = await db.functions.invoke("delete-account", { body });
        const { data: gone } = await admin.auth.admin.getUserById(u.user.id);
        return { apple: (res as { apple?: string; deleted?: boolean } | null)?.apple ?? fnError?.message, deleted: (res as { deleted?: boolean } | null)?.deleted === true && !gone.user };
      };
      const sub = `001.${run}.apple`;
      const r1 = await deleting("native", sub, { apple: { client: "native", authorizationCode: `fake:${sub}` } });
      check("Apple revoke: an iPhone code is swapped and revoked, and the account is deleted", r1.apple === "revoked" && r1.deleted, r1);
      const r2 = await deleting("web", `${sub}2`, { apple: { client: "web", authorizationCode: `fake:${sub}2` } });
      check("Apple revoke: an Android code is swapped with its return URL and revoked, and the account is deleted", r2.apple === "revoked" && r2.deleted, r2);
      const users = async () => Number((await sql`select count(*)::int as n from auth.users`)[0].n);

      // Wrong Apple ID, case 1: one with no 4Core account. Nothing is revoked, no account is made, and this one goes.
      const before1 = await users();
      const r3 = await deleting("other", `${sub}3`, { apple: { client: "web", authorizationCode: "fake:001.nobody-here" } });
      check("Apple revoke: another Apple ID's code is not revoked, and the account is still deleted", r3.apple === "mismatch" && r3.deleted, r3);
      check("Apple revoke: a code for an Apple ID with no account makes no account", (await users()) === before1, { before: before1, after: await users() });

      // Wrong Apple ID, case 2: one that belongs to another member. Nothing of theirs is revoked, linked or deleted.
      const otherSub = `001.${run}.other-member`;
      const otherEmail = `apple-alex-${run}@example.com`;
      const { data: other } = await admin.auth.admin.createUser({ email: otherEmail, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Alex", date_of_birth: "1994-04-04" } });
      if (!other.user) throw new Error("Could not make the other member.");
      made.push(other.user.id);
      await sql`insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at) values (${otherSub}, ${other.user.id}, jsonb_build_object('sub', ${otherSub}::text, 'email', ${otherEmail}::text), 'apple', now(), now())`;
      const before2 = await users();
      const r3b = await deleting("other-member", `${sub}3b`, { apple: { client: "web", authorizationCode: `fake:${otherSub}` } });
      check("Apple revoke: another member's Apple ID is not revoked, and the account is still deleted", r3b.apple === "mismatch" && r3b.deleted, r3b);
      const { data: still } = await admin.auth.admin.getUserById(other.user.id);
      const theirs = (still.user?.identities ?? []).map((i) => `${i.provider}:${i.identity_data?.["sub"] ?? ""}`).sort();
      check("Apple revoke: the other member is untouched, Apple ID and all", Boolean(still.user) && theirs.includes(`apple:${otherSub}`) && theirs.length === 2, theirs);
      check("Apple revoke: no account is made or linked", (await users()) === before2, { before: before2, after: await users() });
      const r4 = await deleting("missing", `${sub}4`, {});
      check("Apple revoke: no credential sent (Apple off on the phone): skipped, still deleted", r4.apple === "missing" && r4.deleted, r4);
      const r5 = await deleting("refused", `${sub}5`, { apple: { client: "native", authorizationCode: "fake-bad" } });
      check("Apple revoke: Apple refusing the code never stops the deletion", r5.apple === "failed" && r5.deleted, r5);
      const r6 = await deleting("none", null, { apple: { client: "native", authorizationCode: `fake:${sub}` } });
      check("Apple revoke: an account without Apple sign-in sends nothing to Apple", r6.apple === "none" && r6.deleted, r6);
    } finally {
      await sql.close();
    }
  }

  /**
   * A profile-less account as Google sign-in makes one. GoTrue's admin API always inserts an email account as provider
   * "email" (its app_metadata is merged after the insert, too late for the trigger), so it is made by phone, which the
   * trigger treats like any provider, then given an email and password to sign in with. The trigger runs only on insert.
   */
  async function providerAccount(address: string) {
    const phone = `4477${Date.now().toString().slice(-7)}`;
    const { data: made1, error } = await admin.auth.admin.createUser({ phone, password, phone_confirm: true, app_metadata: TEST_DATA, user_metadata: { full_name: "Sam Test" } });
    if (error || !made1.user) throw new Error(`Could not make a provider account: ${error?.message}`);
    made.push(made1.user.id);
    const { data: withEmail, error: e2 } = await admin.auth.admin.updateUserById(made1.user.id, { email: address, email_confirm: true, password });
    if (e2) throw new Error(`Could not give it an email: ${e2.message}`);
    return withEmail;
  }
} catch (error) {
  check("run", false, error instanceof Error ? error.message : error);
} finally {
  for (const id of made) await admin.auth.admin.deleteUser(id);
}

for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass || !detail ? "" : `: ${detail}`}`);
if (results.some(([, pass]) => !pass)) process.exit(1);
