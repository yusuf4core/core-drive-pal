// POST with the user's access token. Deletes their files, then the auth user (which cascades to every row they own),
// then checks nothing is left. Every step is safe to run again, so a second call finishes what a first one started,
// even after the auth user is gone. A step that still fails after DELETE_ATTEMPTS tries is logged and the team is
// emailed (alertTeam), so no deletion is left half done without anyone knowing.
//
// Why the retries: on the smallest database, a user delete (one statement cascading through every table) can stall
// past Supabase Auth's 10 s request deadline when the database is briefly overloaded. Auth then cancels it.
import { DELETE_ATTEMPTS, deleteRetryDelayMs, deletionAlertText, deletionCaller, deletionIncompleteMessage, type DeletionStep } from "../../../packages/core/src/account.ts";
import { isTestData } from "../../../packages/core/src/moderation.ts";
import { DELETE_BATCH } from "../../../packages/core/src/activity-sources.ts";
import { appleCredentialFrom, appleSubFromIdentities, type AppleRevokeOutcome } from "../../../packages/core/src/apple-revoke.ts";
import { revokeApple } from "./apple.ts";
import { alertTeam } from "../_shared/alerts.ts";
import { adminClient, corsHeaders, json, SERVER_ONLY_USER_TABLES, SHARE_CARD_BUCKET, USER_BUCKETS, USER_TABLES } from "../_shared/http.ts";
import { t, speaks } from "../_shared/i18n.ts";

type Admin = ReturnType<typeof adminClient>;
type AuthAnswer = { status?: number; code?: string; message: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const describe = (error: unknown): string => (error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : String(error));

/** The token's claims. Only read after Supabase Auth has checked the token's signature. */
function claims(token: string): { sub?: string; app_metadata?: unknown } {
  try {
    const part = token.split(".")[1] ?? "";
    return JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
  } catch {
    return {};
  }
}

type Timings = Partial<Record<DeletionStep, number>>;

/** Runs one step, trying again after a short wait. Throws the last error once the tries are used up. */
async function step<T>(name: DeletionStep, userId: string, timings: Timings, work: () => Promise<T>): Promise<T> {
  let last: unknown;
  const started = performance.now();
  for (let attempt = 1; attempt <= DELETE_ATTEMPTS; attempt++) {
    await sleep(deleteRetryDelayMs(attempt));
    try {
      const result = await work();
      timings[name] = Math.round(performance.now() - started);
      return result;
    } catch (error) {
      last = error;
      console.error(JSON.stringify({ event: "account-deletion-step-failed", user_id: userId, step: name, attempt, error: describe(error) }));
    }
  }
  throw Object.assign(new Error(describe(last)), { step: name });
}

/** Deletes every file in the member's folder in each bucket, page by page. Safe when there are none. */
async function deleteFiles(admin: Admin, userId: string): Promise<number> {
  let deleted = 0;
  for (const bucket of USER_BUCKETS) {
    for (;;) {
      const { data: files, error } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
      if (error) throw new Error(`listing ${bucket}: ${error.message}`);
      if (!files.length) break;
      const { error: removeError } = await admin.storage.from(bucket).remove(files.map((f) => `${userId}/${f.name}`));
      if (removeError) throw new Error(`removing from ${bucket}: ${removeError.message}`);
      deleted += files.length;
      if (files.length < 1000) break;
    }
  }
  // Public share card pictures are named by link, not member: found through the member's links (deleted ones too).
  // DELETE_BATCH at a time: the ids go in the request URL, and the server may return fewer than asked (its max_rows),
  // so only an empty page ends the loop. Each page is deleted before the next is read.
  for (;;) {
    const { data: links, error } = await admin.from("share_links").select("id, image_path").eq("user_id", userId).order("id").limit(DELETE_BATCH);
    if (error) throw new Error(`listing share links: ${error.message}`);
    if (!links.length) break;
    const { error: removeError } = await admin.storage.from(SHARE_CARD_BUCKET).remove(links.map((l) => l.image_path as string));
    if (removeError) throw new Error(`removing share cards: ${removeError.message}`);
    // The rows would go with the auth user. Deleting them now moves on to the next page, and a retry starts after it.
    const { error: rowError } = await admin.from("share_links").delete().in("id", links.map((l) => l.id as string));
    if (rowError) throw new Error(`deleting share links: ${rowError.message}`);
    deleted += links.length;
  }
  return deleted;
}

/** Deletes the auth user. A delete that timed out may still have gone through, so a failure is checked before retrying. */
async function deleteAuthUser(admin: Admin, userId: string): Promise<void> {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (!error) return;
  const { data, error: lookupError } = await admin.auth.admin.getUserById(userId);
  if (!data?.user && (lookupError as AuthAnswer | null)?.code === "user_not_found") return;
  throw new Error(describe(error));
}

/** Rows still holding the member's ID after the cascade. Any found are deleted, then counted again. */
async function clearLeftovers(admin: Admin, userId: string): Promise<string[]> {
  const left: string[] = [];
  for (const [table, owner] of [...USER_TABLES, ...SERVER_ONLY_USER_TABLES]) {
    const { count, error } = await admin.from(table).select("*", { count: "exact", head: true }).eq(owner, userId);
    if (error) throw new Error(`counting ${table}: ${error.message}`);
    if (!count) continue;
    const { error: deleteError } = await admin.from(table).delete().eq(owner, userId);
    if (deleteError) throw new Error(`deleting from ${table}: ${deleteError.message}`);
    const { count: after } = await admin.from(table).select("*", { count: "exact", head: true }).eq(owner, userId);
    if (after) left.push(table);
  }
  if (left.length) throw new Error(`rows left in ${left.join(", ")}`);
  return left;
}

Deno.serve(speaks(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: t("errors:server.signInDelete") }, 401);
  const admin = adminClient();

  // Who is asking. Auth checks the token first, so "user not found" is a real token for an account already deleted:
  // carry on and finish the job for that ID.
  let who: ReturnType<typeof deletionCaller> = "unreachable";
  let userId = "";
  let lastAnswer = "";
  for (let attempt = 1; attempt <= DELETE_ATTEMPTS && who === "unreachable"; attempt++) {
    await sleep(deleteRetryDelayMs(attempt));
    const { data, error } = await admin.auth.getUser(token);
    const answer = (error ?? {}) as AuthAnswer;
    who = deletionCaller({ user: !!data.user, status: answer.status, code: answer.code });
    userId = data.user?.id ?? "";
    lastAnswer = error ? `${answer.status ?? "no status"} ${answer.code ?? ""} ${answer.message}` : "";
  }
  if (who === "already-deleted") userId = claims(token).sub ?? "";
  if (who === "signed-out" || (who === "already-deleted" && !userId)) return json({ error: t("errors:server.signInDelete") }, 401);
  if (who === "unreachable") {
    console.error(JSON.stringify({ event: "account-deletion-step-failed", step: "caller", error: lastAnswer }));
    return json({ error: deletionIncompleteMessage("caller"), step: "caller" }, 503);
  }
  const testData = isTestData(claims(token).app_metadata);

  // Sign in with Apple: Apple's token is revoked first, from the credential the phone sent (apple.ts). Inert until the
  // Apple secrets exist, and it never stops the deletion. Only an account that still exists has identities to read.
  let apple: AppleRevokeOutcome = "none";
  if (who !== "already-deleted") {
    const body = await req.json().catch(() => null);
    const { data: found } = await admin.auth.admin.getUserById(userId);
    apple = await revokeApple({ appleSub: appleSubFromIdentities(found?.user?.identities), credential: appleCredentialFrom(body), fake: testData });
    if (apple !== "none") console.log(JSON.stringify({ event: "apple-revoke", user_id: userId, outcome: apple }));
  }

  // How long each step took, in ms, for the log line.
  const timings: Timings = {};
  let filesDeleted = 0;
  let authUserGone = who === "already-deleted";
  let current: DeletionStep = "files";
  try {
    // Files first: storage objects do not cascade from auth.users.
    filesDeleted = await step("files", userId, timings, () => deleteFiles(admin, userId));
    // Every table references auth.users with on delete cascade, so this removes all their rows.
    if (!authUserGone) {
      current = "auth-user";
      await step("auth-user", userId, timings, () => deleteAuthUser(admin, userId));
      authUserGone = true;
    }
    current = "leftovers";
    const leftovers = await step("leftovers", userId, timings, () => clearLeftovers(admin, userId));
    console.log(JSON.stringify({ event: "account-deleted", user_id: userId, files: filesDeleted, repeat: who === "already-deleted", ms: timings }));
    return json({ deleted: true, filesDeleted, leftovers, apple });
  } catch (error) {
    const failed = ((error as { step?: DeletionStep }).step ?? current) as DeletionStep;
    const message = describe(error);
    console.error(JSON.stringify({ event: "account-deletion-incomplete", user_id: userId, step: failed, files: filesDeleted, auth_user_gone: authUserGone, error: message, ms: timings }));
    await alertTeam({ kind: "deletion", itemId: userId, what: deletionAlertText({ userId, step: failed, error: message, filesDeleted, authUserGone }) }, { testData });
    return json({ error: deletionIncompleteMessage(failed), step: failed }, 500);
  }
}));
