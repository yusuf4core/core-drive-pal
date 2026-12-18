// Live check of the deployed edge functions. Creates two users, exercises username-check, export-data and
// delete-account, runs the push sender against a fake Expo, and removes everything it made. Usage: bun packages/api/tests/functions.ts
import { createClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { promisePlayFair } from "../src/play-fair";
import { pushSendChecks } from "./push-send";

const url = process.env["SUPABASE_URL"]!;
const publishable = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
const admin = createClient(url, process.env["SUPABASE_SECRET_KEY"]!, { auth: { persistSession: false, autoRefreshToken: false } });
const run = Date.now().toString(36);
const results: Array<[string, boolean, string | undefined]> = [];
const check = (name: string, pass: boolean, detail?: unknown) => results.push([name, pass, detail === undefined ? undefined : JSON.stringify(detail)]);
const users: string[] = [];

async function user(label: string) {
  const email = `fn-${label}-${run}@example.com`;
  const password = `Fn-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: "1990-01-01" } });
  if (error) throw error;
  users.push(data.user.id);
  const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: e } = await client.auth.signInWithPassword({ email, password });
  if (e) throw e;
  return { id: data.user.id, client };
}

async function main() {
  const a = await user("a");
  const b = await user("b");
  const taken = `taken_${run}`.slice(0, 20);
  await admin.from("profiles").update({ username: taken }).eq("id", b.id);

  const ask = async (client: typeof a.client | null, username: string) => {
    const { data, error } = await (client ?? createClient(url, publishable)).functions.invoke("username-check", { body: { username } });
    return error ? { error: error.message } : data;
  };
  check("username-check: free name is available", (await ask(a.client, `free_${run}`.slice(0, 20)))?.available === true);
  const takenResult = await ask(a.client, taken.toUpperCase());
  check("username-check: taken name (any case) is not available", takenResult?.available === false && /taken/.test(takenResult.reason), takenResult);
  check("username-check: owner may keep their own name", (await ask(b.client, taken))?.available === true);
  const blocked = await ask(null, "xX_sh1t_Xx");
  check("username-check: blocked word refused (signed out too)", blocked?.available === false && /allowed/.test(blocked.reason), blocked);
  check("username-check: reserved name refused", (await ask(a.client, "admin"))?.available === false);
  check("username-check: bad format refused", (await ask(a.client, "no spaces"))?.available === false);

  // Data for A: a food log, a workout with a set, and an avatar file.
  const today = new Date().toISOString().slice(0, 10);
  await a.client.from("food_logs").insert({ user_id: a.id, logged_on: today, logged_time: "08:00", meal: "breakfast", name: "Oats", serving_label: "40 g" });
  const { data: w } = await a.client.from("workouts").insert({ user_id: a.id, programme_id: "p", day_id: "d", title: "Upper A", performed_on: today }).select().single();
  await a.client.from("workout_sets").insert({ user_id: a.id, workout_id: w!.id, exercise_position: 0, set_position: 0, exercise_id: "bench-press", exercise_name: "Bench", weight_kg: 80, reps: 8 });
  await a.client.storage.from("avatars").upload(`${a.id}/avatar.png`, new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }));
  // A progress photo on the server, and one kept on the phone only (a row, no file).
  const photoId = crypto.randomUUID();
  const photoUpload = await a.client.storage.from("progress-photos").upload(`${a.id}/${photoId}.jpg`, new Blob([new Uint8Array([255, 216, 255, 224])], { type: "image/jpeg" }));
  check("progress photo uploads to A's own folder", photoUpload.error === null, photoUpload.error?.message);
  const photoRows = await a.client.from("progress_photos").insert([
    { id: photoId, user_id: a.id, taken_on: today, pose: "front", storage_path: `${a.id}/${photoId}.jpg`, local_only: false, bodyweight_kg: 82 },
    { id: crypto.randomUUID(), user_id: a.id, taken_on: today, pose: "side", storage_path: null, local_only: true, bodyweight_kg: 82 },
  ]);
  check("progress photo rows save, on the server and phone only", photoRows.error === null, photoRows.error?.message);
  await b.client.from("food_logs").insert({ user_id: b.id, logged_on: today, logged_time: "09:00", meal: "breakfast", name: "B's eggs", serving_label: "2" });

  // The Play fair pledge, so the export and the delete both have it to cover.
  const promised = await promisePlayFair(a.client);
  check("A promises to play fair", promised !== null);

  const exp = await a.client.functions.invoke("export-data", { body: {} });
  const tables = exp.data?.tables ?? {};
  check("export-data: returns every table", Object.keys(tables).length === 60, Object.keys(tables).length); // 52, health_connections and daily_health (#32), bug_reports, one_on_ones and one_on_one_scores, and the 3 together tables
  check("export-data: includes progress photos, both kinds", tables.progress_photos?.length === 2 && tables.progress_photos.some((p: { local_only: boolean }) => p.local_only));
  check("export-data: includes A's rows", tables.food_logs?.length === 1 && tables.workouts?.length === 1 && tables.workout_sets?.length === 1 && tables.profiles?.[0]?.id === a.id);
  check("export-data: includes the Play fair promise with its date", tables.profiles?.[0]?.play_fair_at === promised, tables.profiles?.[0]?.play_fair_at);
  check("export-data: contains none of B's rows", !JSON.stringify(exp.data).includes(b.id) && !JSON.stringify(exp.data).includes("B's eggs"));
  const exportFiles: Array<{ bucket: string; url: string | null }> = exp.data?.files ?? [];
  check("export-data: lists A's files, the progress photo with a working link", exportFiles.length === 2 && exportFiles.some((f) => f.bucket === "progress-photos" && f.url), exportFiles);
  const photoLink = exportFiles.find((f) => f.bucket === "progress-photos")?.url;
  check("export-data: the photo link opens", photoLink ? (await fetch(photoLink)).ok : false);
  const anonExport = await createClient(url, publishable).functions.invoke("export-data", { body: {} });
  check("export-data: refuses signed-out callers", anonExport.error !== null);

  const del = await a.client.functions.invoke("delete-account", { body: {} });
  check("delete-account: reports deletion with nothing left", del.data?.deleted === true && del.data?.filesDeleted === 2 && del.data?.leftovers?.length === 0, del.data ?? del.error?.message);
  const { data: gone } = await admin.auth.admin.getUserById(a.id);
  check("delete-account: auth user is gone", gone.user === null);
  const { count } = await admin.from("food_logs").select("*", { count: "exact", head: true }).eq("user_id", a.id);
  check("delete-account: rows are gone", count === 0);
  const { data: files } = await admin.storage.from("avatars").list(a.id);
  const { data: photos } = await admin.storage.from("progress-photos").list(a.id);
  check("delete-account: files are gone, progress photos included", (files ?? []).length === 0 && (photos ?? []).length === 0);
  const { count: photoRowsLeft } = await admin.from("progress_photos").select("*", { count: "exact", head: true }).eq("user_id", a.id);
  check("delete-account: progress photo rows are gone", photoRowsLeft === 0);
  const { count: profileLeft } = await admin.from("profiles").select("*", { count: "exact", head: true }).eq("id", a.id);
  check("delete-account: the profile and its Play fair promise are gone", profileLeft === 0);
  const { count: bCount } = await admin.from("food_logs").select("*", { count: "exact", head: true }).eq("user_id", b.id);
  check("delete-account: B is untouched", bCount === 1);

  // A second call finishes the job: with the account already gone, the same token still clears what is left.
  const again = await a.client.functions.invoke("delete-account", { body: {} });
  check("delete-account: a repeat call after deletion reports it deleted", again.data?.deleted === true && again.data?.filesDeleted === 0, again.data ?? again.error?.message);
  const c = await user("c");
  await c.client.storage.from("avatars").upload(`${c.id}/avatar.png`, new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }));
  await admin.auth.admin.deleteUser(c.id); // Half done: the auth user went, the file stayed.
  const finish = await c.client.functions.invoke("delete-account", { body: {} });
  const { data: cFiles } = await admin.storage.from("avatars").list(c.id);
  check("delete-account: finishes a half-done deletion (auth user gone, file left)", finish.data?.deleted === true && finish.data?.filesDeleted === 1 && (cFiles ?? []).length === 0, finish.data ?? finish.error?.message);
  const forged = await createClient(url, publishable, { global: { headers: { Authorization: "Bearer not.a.token" } } }).functions.invoke("delete-account", { body: {} });
  check("delete-account: refuses a token Auth does not accept", forged.error !== null && forged.data?.deleted !== true);

  // bug-report: B's own report is sent once (test accounts are logged, not emailed), and nobody else's.
  const report = await b.client.from("bug_reports").insert({ kind: "bug", body: "Functions test report", screen: "/settings/help" }).select("id").single();
  const sentReport = report.data ? await b.client.functions.invoke("bug-report", { body: { id: report.data.id } }) : null;
  check("bug-report: handles the member's own report", sentReport?.data?.ok === true, sentReport?.data ?? sentReport?.error?.message ?? report.error?.message);
  const { data: marked } = report.data ? await admin.from("bug_reports").select("emailed_at").eq("id", report.data.id).single() : { data: null };
  check("bug-report: marks it handled, so it is never sent twice", Boolean(marked?.emailed_at));
  const stranger = await c.client.functions.invoke("bug-report", { body: { id: report.data?.id } });
  check("bug-report: refuses someone else's report", stranger.data?.ok !== true);

  // squad: moderation secrets are seen by the function (only whether each is set; nothing is sent).
  const notAdmin = await b.client.functions.invoke("squad", { body: { action: "moderation-setup" } });
  check("squad: only an admin sees the moderation setup", Boolean(notAdmin.error));
  await admin.from("admins").insert({ user_id: b.id });
  const setup = await b.client.functions.invoke("squad", { body: { action: "moderation-setup" } });
  const s = setup.data as { openAiKey?: boolean; resendKey?: boolean; alertEmail?: boolean; sent?: boolean } | null;
  check("squad: OPENAI_API_KEY, RESEND_API_KEY and MODERATION_ALERT_EMAIL are set", s?.openAiKey === true && s.resendKey === true && s.alertEmail === true && s.sent === undefined, s ?? setup.error?.message);

  // connections: Google Health is offered (not "Coming soon") once GOOGLE_HEALTH_CLIENT_SECRET is set in Supabase.
  const conn = await b.client.functions.invoke("connections", { body: { action: "status" } });
  const google = (conn.data as { providers?: Array<{ provider: string; available: boolean }> } | null)?.providers?.find((p) => p.provider === "google_health");
  check("connections: Google Health is available (GOOGLE_HEALTH_CLIENT_SECRET set)", google?.available === true, google ?? conn.error?.message);

  // push-send: the sender against a fake Expo on this machine, with its own members (push-send.ts).
  await pushSendChecks(url, publishable, admin, check);
}

let crashed = false;
try { await main(); } catch (e) { crashed = true; console.error(e); }
for (const id of users) {
  for (const bucket of ["avatars", "progress-photos", "post-photos"]) {
    const { data } = await admin.storage.from(bucket).list(id);
    if (data?.length) await admin.storage.from(bucket).remove(data.map((f) => `${id}/${f.name}`));
  }
  await admin.auth.admin.deleteUser(id).catch(() => {});
}
for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !detail ? "" : `  ${detail}`}`);
const failed = results.filter((r) => !r[1]).length;
console.log(`\n${results.length - failed}/${results.length} checks passed. Test users deleted.`);
if (crashed || failed) process.exit(1);
