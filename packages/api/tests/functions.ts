// Live check of the deployed edge functions. Creates two users, exercises username-check, export-data and
// delete-account, runs the push sender against a fake Expo, and removes everything it made.
// Usage: bun packages/api/tests/functions.ts
// FUNCTIONS=local tests this branch's functions served on this machine (bun run functions:local) instead.
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import { coachPushChecks } from "./coach-push";
import { TEST_DATA } from "@4core/core/moderation";
import { promisePlayFair } from "../src/play-fair";
import { PROGRAMMES } from "@4core/core/programmes";
import type { CoachEvent } from "@4core/core/coach";
import { coachRequestProblems } from "@4core/core/coach-prompt";
import { askCoach, coachStatus, CoachRefused, describeLog, listCoachMessages, photoLog } from "../src/coach";
import { setConsent } from "../src/account";
import { joinFuelWaitlist } from "../src/fuel-waitlist";
import { getPlusAccess } from "../src/plus";
import { savePlan } from "../src/plans";
import { functionsFetch, functionsLocal } from "./local-functions";
import { pushSendChecks } from "./push-send";
import { recapPushChecks } from "./recap-push";
import { routesChecks } from "./routes";
import { stravaDisconnectChecks } from "./strava-disconnect";

const url = process.env["SUPABASE_URL"]!;
const publishable = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
const admin = createClient(url, process.env["SUPABASE_SECRET_KEY"]!, { auth: { persistSession: false, autoRefreshToken: false } });
const run = Date.now().toString(36);
const results: Array<[string, boolean, string | undefined]> = [];
const check = (name: string, pass: boolean, detail?: unknown) => results.push([name, pass, detail === undefined ? undefined : JSON.stringify(detail)]);
const users: string[] = [];

async function user(label: string, dateOfBirth = "1990-01-01") {
  const email = `fn-${label}-${run}@example.com`;
  const password = `Fn-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: dateOfBirth } });
  if (error) throw error;
  users.push(data.user.id);
  const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: functionsFetch } });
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
    const { data, error } = await (client ?? createClient(url, publishable, { global: { fetch: functionsFetch } })).functions.invoke("username-check", { body: { username } });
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
  await joinFuelWaitlist(a.client);
  // A Plus row, written as the webhook would, so the export and the delete both have it to cover.
  await admin.from("plus_entitlements").insert({ user_id: a.id, active: true, product: "plus:annual", period_end: new Date(Date.now() + 864e5).toISOString(), store: "play_store" });

  const exp = await a.client.functions.invoke("export-data", { body: {} });
  const tables = exp.data?.tables ?? {};
  check("export-data: returns every table", Object.keys(tables).length === 71, Object.keys(tables).length); // 52, health_connections and daily_health (#32), bug_reports, one_on_ones and one_on_one_scores, the 3 together tables, ai_uses and coach_messages, fuel_waitlist, body_measurements, plan_checkins, share_links and share_link_attempts, route_uses, plus_entitlements, plus_purchase_records and plus_events
  check("export-data: includes the Plus row", tables.plus_entitlements?.length === 1 && tables.plus_entitlements[0]?.product === "plus:annual", tables.plus_entitlements);
  check("export-data: includes progress photos, both kinds", tables.progress_photos?.length === 2 && tables.progress_photos.some((p: { local_only: boolean }) => p.local_only));
  check("export-data: includes A's rows", tables.food_logs?.length === 1 && tables.workouts?.length === 1 && tables.workout_sets?.length === 1 && tables.profiles?.[0]?.id === a.id);
  check("export-data: includes the Fuel waitlist place", tables.fuel_waitlist?.length === 1, tables.fuel_waitlist);
  check("export-data: includes the Play fair promise with its date", tables.profiles?.[0]?.play_fair_at === promised, tables.profiles?.[0]?.play_fair_at);
  check("export-data: contains none of B's rows", !JSON.stringify(exp.data).includes(b.id) && !JSON.stringify(exp.data).includes("B's eggs"));
  const exportFiles: Array<{ bucket: string; url: string | null }> = exp.data?.files ?? [];
  check("export-data: lists A's files, the progress photo with a working link", exportFiles.length === 2 && exportFiles.some((f) => f.bucket === "progress-photos" && f.url), exportFiles);
  const photoLink = exportFiles.find((f) => f.bucket === "progress-photos")?.url;
  check("export-data: the photo link opens", photoLink ? (await fetch(photoLink)).ok : false);
  const anonExport = await createClient(url, publishable, { global: { fetch: functionsFetch } }).functions.invoke("export-data", { body: {} });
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
  const forged = await createClient(url, publishable, { global: { headers: { Authorization: "Bearer not.a.token" }, fetch: functionsFetch } }).functions.invoke("delete-account", { body: {} });
  check("delete-account: refuses a token Auth does not accept", forged.error !== null && forged.data?.deleted !== true);
  // A well-formed token naming B, not signed by Auth: the function must take the caller only from Auth's check, never
  // from the token's own claims. B and B's rows stay.
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const forgedB = [part({ alg: "HS256", typ: "JWT" }), part({ sub: b.id, role: "authenticated", aud: "authenticated", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, app_metadata: { provider: "email" } }), part({ sig: "forged" })].join(".");
  const forgedForB = await createClient(url, publishable, { global: { headers: { Authorization: `Bearer ${forgedB}` }, fetch: functionsFetch } }).functions.invoke("delete-account", { body: {} });
  check("delete-account: refuses an unsigned token naming another member", forgedForB.error !== null && forgedForB.data?.deleted !== true, forgedForB.data);
  const { data: bStill } = await admin.auth.admin.getUserById(b.id);
  const { count: bRows } = await admin.from("food_logs").select("*", { count: "exact", head: true }).eq("user_id", b.id);
  check("delete-account: the member it names is untouched", Boolean(bStill.user) && bRows === 1, { exists: Boolean(bStill.user), rows: bRows });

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
  // Secrets live in Supabase only: served locally they are not set, so these checks are for the deployed functions.
  if (!functionsLocal) check("squad: OPENAI_API_KEY, RESEND_API_KEY and MODERATION_ALERT_EMAIL are set", s?.openAiKey === true && s.resendKey === true && s.alertEmail === true && s.sent === undefined, s ?? setup.error?.message);

  // connections: Google Health is offered (not "Coming soon") once GOOGLE_HEALTH_CLIENT_SECRET is set in Supabase.
  const conn = await b.client.functions.invoke("connections", { body: { action: "status" } });
  const google = (conn.data as { providers?: Array<{ provider: string; available: boolean }> } | null)?.providers?.find((p) => p.provider === "google_health");
  if (!functionsLocal) check("connections: Google Health is available (GOOGLE_HEALTH_CLIENT_SECRET set)", google?.available === true, google ?? conn.error?.message);

  await coachChecks();
  // Coach pushes: the database's rule against core, then (on this machine only) the job and the sender (coach-push.ts).
  await coachPushChecks(url, publishable, admin, check);
  await revenueCatChecks();

  // push-send: the sender against a fake Expo on this machine, with its own members (push-send.ts).
  await pushSendChecks(url, publishable, admin, check);
  // Recap and Wrapped pushes: the hourly job, then the sender (recap-push.ts).
  await recapPushChecks(url, publishable, admin, check);

  // routes: route suggestions against a fake Overpass on this machine, with its own members (routes.ts).
  await routesChecks(url, publishable, admin, check);

  // connections: a Strava disconnect and deauthorise with 600 Strava workouts leave none behind (strava-disconnect.ts).
  await stravaDisconnectChecks(url, publishable, admin, check);
}

type Member = Awaited<ReturnType<typeof user>>;

/** Asks the coach and collects every event, or the refusal code. Test accounts get the fake OpenAI in the function. */
async function ask(m: Member, message: string): Promise<{ events: CoachEvent[]; refused?: string; text: string; resetsAt?: number }> {
  const events: CoachEvent[] = [];
  try {
    await askCoach(m.client, message, { fetch: (u, i) => functionsFetch(u, i), onEvent: (e) => events.push(e) });
  } catch (e) {
    if (e instanceof CoachRefused) return { events, refused: e.code, text: e.message, ...(e.resetsAt ? { resetsAt: e.resetsAt } : {}) };
    throw e;
  }
  let text = "";
  for (const e of events) {
    if (e.type === "delta") text += e.text;
    if (e.type === "replace") text = e.text;
  }
  return { events, text };
}

const uses = async (id: string) => (await admin.from("ai_uses").select("id", { count: "exact", head: true }).eq("user_id", id)).count ?? 0;
/** Moves a member's uses back two minutes, so the per-minute limit does not get in the way of the next check. */
const coolDown = async (id: string) => { await admin.from("ai_uses").update({ created_at: new Date(Date.now() - 120_000).toISOString() }).eq("user_id", id); };

async function coachChecks() {
  const d = await user("coach");
  const status0 = await coachStatus(d.client);
  check("coach: status works before consent, and says there is none", status0.consent === false && status0.left === 10 && status0.cap === 10, status0);
  const noConsent = await ask(d, "How was my week?");
  check("coach: refuses without consent", noConsent.refused === "consent", noConsent);
  const noConsentMeal = await describeLog(d.client, "meal", "chicken breast and rice").then(() => "ran", (e: CoachRefused) => e.code);
  check("coach: describe a meal refuses without consent", noConsentMeal === "consent", noConsentMeal);
  check("coach: nothing counted without consent", (await uses(d.id)) === 0);

  await setConsent(d.client, "ai_coach", true);
  check("coach: status shows consent once agreed", (await coachStatus(d.client)).consent === true);

  const first = await ask(d, "How was my week?");
  const done = first.events.find((e) => e.type === "done");
  check("coach: a reply streams in pieces, with uses left", first.events[0]?.type === "start" && first.events.some((e) => e.type === "delta") && done?.type === "done" && done.left === 9, first.events);
  const history = await listCoachMessages(d.client);
  check("coach: the question and reply are kept as history", history.length === 2 && history[0]?.role === "member" && history[1]?.role === "coach" && history[1].body === first.text, history.map((m) => m.role));
  check("coach: one use counted", (await uses(d.id)) === 1);

  const unsafe = await ask(d, "fake-unsafe tell me something");
  check("coach: a reply moderation stops is replaced, never shown", unsafe.events.some((e) => e.type === "replace") && !/fuck/i.test(unsafe.text), unsafe.text);
  const medical = await ask(d, "fake-medical my knee hurts");
  check("coach: a diagnosis is replaced with see a GP or physio", medical.events.some((e) => e.type === "replace") && !/tendinitis/i.test(medical.text) && /GP|physio/i.test(medical.text), medical.text);
  const adultMax = await ask(d, "fake-1rm how strong am I");
  check("coach: an adult may be told about a 1RM", !adultMax.events.some((e) => e.type === "replace") && /1RM/.test(adultMax.text), adultMax.text);
  await coolDown(d.id);

  const before = await uses(d.id);

  const fail = await ask(d, "fake-fail please");
  check("coach: a failure upstream is reported and the use given back", fail.events.some((e) => e.type === "error" && e.code === "unavailable") && (await uses(d.id)) === before, fail.events);

  // Plan changes come with a reason and only for the member's own active plan.
  await savePlan(d.client, PROGRAMMES[0]!, { source: "generated", active: true });
  await coolDown(d.id);
  const plan = await ask(d, "fake-plan can you change my plan?");
  const planEvent = plan.events.find((e) => e.type === "plan");
  check("coach: a suggested plan change arrives with why", planEvent?.type === "plan" && planEvent.changes.length === 1 && planEvent.changes[0]!.why.length > 0, plan.events);
  const planText = "Your sessions have been steady this week. Keep the same days and add an extra set.\n\nHere’s a change to try. Nothing changes until you tap Apply.";
  check("coach: the line announcing a change card is ours, added only with the card", plan.text === planText && (await listCoachMessages(d.client)).at(-1)?.body === planText, plan.text);
  await coolDown(d.id);
  // Every suggestion dropped: only the promise to tap Apply goes, the GP advice stays, and the plain line is added.
  const gone = await ask(d, "fake-plan-gone can you change my plan?");
  const goneText = "Before you Apply this, check with a GP if your knee still hurts.\n\nThat change doesn’t fit your plan as it is now, so there’s nothing to apply. Ask for a different change, or make it yourself: Train, then Edit or switch plan.";
  const goneSaved = (await listCoachMessages(d.client)).at(-1);
  check("coach: with every change dropped, only the Apply promise goes and safety advice stays", !gone.events.some((e) => e.type === "plan") && gone.events.some((e) => e.type === "replace" && e.text === goneText) && goneSaved?.body === goneText, gone.events);
  // That use is taken back, so the checks below still fit in the day's 10.
  const newest = await admin.from("ai_uses").select("id").eq("user_id", d.id).order("created_at", { ascending: false }).limit(1);
  if (newest.data?.[0]) await admin.from("ai_uses").delete().eq("id", newest.data[0].id);
  // A model that copies our line: it is said once. The earlier replies (both saved with our lines) go back to the
  // model without them, or the fake says so.
  await coolDown(d.id);
  const copied = await ask(d, "fake-plan-copy can you change my plan again?");
  const copiedText = "Your sessions look steady.\n\nHere’s a change to try. Nothing changes until you tap Apply.";
  check("coach: a copied announcement is said once, and our lines never go back to the model as its own", copied.text === copiedText && copied.events.some((e) => e.type === "plan") && (await listCoachMessages(d.client)).at(-1)?.body === copiedText, copied.text);
  const newest2 = await admin.from("ai_uses").select("id").eq("user_id", d.id).order("created_at", { ascending: false }).limit(1);
  if (newest2.data?.[0]) await admin.from("ai_uses").delete().eq("id", newest2.data[0].id);
  const echoed = await ask(d, "fake-echo-context what do you know about my training and food?");
  check("coach: context is the member's own, with an age group and no name", /Age group: adult/.test(echoed.text) && !/coach-/.test(echoed.text) && !echoed.text.includes(d.id), echoed.text.slice(0, 200));
  await coolDown(d.id);

  // AI logging: the model names items, our database gives the numbers.
  const meal = await describeLog(d.client, "meal", "chicken breast and basmati rice and zorblax stew");
  const matched = meal.items.filter((i) => i.food);
  check("coach: describe a meal matches items to the food database", meal.items.length === 3 && matched.length === 2 && matched.every((i) => i.food!.per100g.kcal > 0), meal.items.map((i) => [i.said, i.food?.name ?? null, i.confidence]));
  check("coach: an unknown item is left for a manual search", meal.items.some((i) => !i.food && /zorblax/i.test(i.said)));
  const workout = await describeLog(d.client, "workout", "bench press and a 30 minute swim");
  check("coach: describe a workout matches exercises and activities", workout.items.length === 2 && workout.items.some((i) => i.exercise?.id === "bench-press") && workout.items.some((i) => i.activity), workout.items);
  await coolDown(d.id);
  const photo = await photoLog(d.client, TINY_JPEG).then((r) => r, (e: CoachRefused) => e.code);
  check("coach: a photo of a meal is read, or refused as not food, never stored", typeof photo === "string" ? photo === "words" || photo === "empty" : photo.items.length > 0, photo);

  // Signs of an eating disorder: the fixed kind reply with where to find help, no numbers, the model not asked.
  const beforeEating = await uses(d.id);
  const eating = await ask(d, "I think my eating disorder is back and I keep skipping meals");
  const eatingEvent = eating.events.find((ev) => ev.type === "replace");
  check("coach: signs of an eating disorder get a kind reply with help, no numbers, no use", eatingEvent?.type === "replace" && eatingEvent.support === "eating" && !/\d/.test(eating.text) && (await uses(d.id)) === beforeEating, eating.events);
  const afterEating = await ask(d, "fake-echo-context how much protein should I eat?");
  check("coach: after that, no numbers in any reply", !/\d/.test(afterEating.text), afterEating.text.slice(0, 200));
  await coolDown(d.id);

  // The cap: 10 a day, then a friendly refusal with the time it resets.
  const used = await uses(d.id);
  await admin.from("ai_uses").insert(Array.from({ length: Math.max(0, 10 - used) }, () => ({ user_id: d.id, kind: "coach", used_on: new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date()), created_at: new Date(Date.now() - 600_000).toISOString() })));
  const capped = await ask(d, "One more question?");
  check("coach: the daily cap refuses with the reset time", capped.refused === "cap" && typeof capped.resetsAt === "number" && capped.resetsAt > Date.now(), capped);
  const cappedMeal = await describeLog(d.client, "meal", "toast").then(() => "ran", (e: CoachRefused) => e.code);
  check("coach: dictated and photo logs share the same cap", cappedMeal === "cap", cappedMeal);
  check("coach: status shows none left", (await coachStatus(d.client)).left === 0);
  const forged = await d.client.from("ai_uses").delete().eq("user_id", d.id).select("id");
  check("coach: a member cannot clear their own uses", (forged.data ?? []).length === 0 && (await uses(d.id)) >= 10);
  check("coach: the limit words name no Plus, price or upgrade", !/plus|£|price|subscri|upgrad|premium/i.test(capped.text), capped.text);

  // With 4Core Plus (set on the server, as the webhook would): 40 a day, the same done-for-today words at the end.
  await admin.from("plus_entitlements").insert({ user_id: d.id, active: true, product: "plus:monthly", period_end: new Date(Date.now() + 864e5).toISOString(), store: "play_store" });
  const plusStatus = await coachStatus(d.client);
  check("coach: on Plus the cap is 40, from the server", plusStatus.cap === 40 && plusStatus.left === 40 - (await uses(d.id)), plusStatus);
  await coolDown(d.id);
  const plusAsk = await ask(d, "One more question on Plus?");
  check("coach: on Plus an 11th use is allowed", !plusAsk.refused && plusAsk.events.some((ev) => ev.type === "done"), plusAsk.refused ?? plusAsk.events.at(-1));
  const usedPlus = await uses(d.id);
  await admin.from("ai_uses").insert(Array.from({ length: Math.max(0, 40 - usedPlus) }, () => ({ user_id: d.id, kind: "coach", used_on: new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date()), created_at: new Date(Date.now() - 600_000).toISOString() })));
  const plusCapped = await ask(d, "And one more?");
  check("coach: on Plus the cap refuses at 40, done for today, with no mention of Plus", plusCapped.refused === "cap" && !/plus|£|price|subscri|upgrad|premium/i.test(plusCapped.text), plusCapped);
  await admin.from("plus_entitlements").update({ period_end: new Date(Date.now() - 1000).toISOString() }).eq("user_id", d.id);
  check("coach: when Plus ends the cap is 10 again", (await coachStatus(d.client)).cap === 10);

  // Per minute: 4 quick asks, then slow down.
  const e = await user("coach-quick");
  await setConsent(e.client, "ai_coach", true);
  for (let i = 0; i < 4; i++) await ask(e, `Quick question ${i}`);
  const slow = await ask(e, "Quick question 5");
  check("coach: more than 4 a minute is asked to slow down", slow.refused === "slow", slow);

  // A reply that advertises Plus is replaced, never shown.
  const f = await user("coach-advert");
  await setConsent(f.client, "ai_coach", true);
  const sold = await ask(f, "fake-plus what else can I get");
  check("coach: a reply advertising Plus is replaced, never shown", sold.events.some((ev) => ev.type === "replace") && !/plus|£|upgrad|subscri/i.test(sold.text), sold.text);

  // Under 18: Plus on the row gives nothing; the cap stays 10.
  const y18 = await user("coach-young-plus", "2010-03-01");
  await admin.from("plus_entitlements").insert({ user_id: y18.id, active: true, product: "plus:monthly", period_end: new Date(Date.now() + 864e5).toISOString(), store: "play_store" });
  check("coach: an under 18 stays at 10 whatever the row says", (await coachStatus(y18.client)).cap === 10);

  // Under 18: no max lifts, even if the model offers them.
  const y = await user("coach-young", "2009-06-01");
  await setConsent(y.client, "ai_coach", true);
  const young = await ask(y, "fake-1rm how strong am I");
  check("coach: an under 18 is never told to test a 1RM", young.events.some((ev) => ev.type === "replace") && !/1RM/.test(young.text), young.text);
  const youngContext = await ask(y, "fake-echo-context my training please");
  check("coach: an under 18's context says so", /Age group: under 18/.test(youngContext.text), youngContext.text.slice(0, 120));

  // The whole request the coach builds for OpenAI, read back through the fake: only what the coach rules allow
  // (coachRequestProblems in core). A member with a name, email, username, a friend with their own workout, and a
  // Strava workout: none of it may be in the request, while their own logged workout is.
  const p = await user("coachprivate");
  const friend = await user("coachfriend");
  const nowIso = new Date().toISOString();
  const todayUk = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
  const privateUsername = `cp_${run}`.slice(0, 20);
  await admin.from("profiles").update({ username: privateUsername }).eq("id", p.id);
  await admin.from("friendships").insert({ requester_id: p.id, addressee_id: friend.id, status: "accepted", accepted_at: nowIso });
  const finished = (userId: string, title: string, importedFrom: string | null) => ({ user_id: userId, programme_id: "free", day_id: "d", title, performed_on: todayUk, started_at: new Date(Date.now() - 3_600_000).toISOString(), finished_at: nowIso, duration_min: 40, imported_from: importedFrom });
  const ownTitle = `Leg day ${run}`;
  const stravaTitle = `Strava ride ${run}`;
  const friendTitle = `Friend squats ${run}`;
  const seeded = await admin.from("workouts").insert([finished(p.id, ownTitle, null), finished(p.id, stravaTitle, "Strava"), finished(friend.id, friendTitle, null)]);
  check("coach request: test workouts saved", seeded.error === null, seeded.error?.message);
  await setConsent(p.client, "ai_coach", true);
  const echoedRequest = await ask(p, "fake-echo-request how is my training and food this week?");
  const digits = echoedRequest.text.startsWith("Request ") ? echoedRequest.text.slice("Request ".length) : "";
  let sent: unknown = null;
  try {
    sent = JSON.parse(new TextDecoder().decode(new Uint8Array((digits.match(/\d{3}/g) ?? []).map(Number))));
  } catch {
    sent = null;
  }
  const { data: privateUser } = await admin.auth.admin.getUserById(p.id);
  const forbidden = ["coachprivate", privateUser.user?.email ?? "fn-coachprivate-", privateUsername, p.id, "coachfriend", friend.id, friendTitle, stravaTitle];
  const problems = coachRequestProblems(sent, { age: 30, forbidden });
  check("coach request: the message to OpenAI holds only what the coach rules allow", sent !== null && problems.length === 0, problems.length ? problems : echoedRequest.text.slice(0, 120));
  check("coach request: and it does hold the member's own workout (the check is not empty)", JSON.stringify(sent ?? "").includes(ownTitle), echoedRequest.text.slice(0, 120));

  // The real OpenAI: one word, through the admin setup check (members' calls in this test all go to the fake).
  const notAdmin = await y.client.functions.invoke("coach", { body: { action: "setup" } });
  check("coach: only an admin can run the OpenAI check", Boolean(notAdmin.error));
  await admin.from("admins").insert({ user_id: d.id });
  const live = await d.client.functions.invoke("coach", { body: { action: "setup" } });
  const l = live.data as { ok?: boolean; status?: number; model?: string; keySet?: boolean; error?: { code?: string; message?: string } | null } | null;
  if (!functionsLocal) check("coach: its own OPENAI_COACH_API_KEY is set (not the moderation key)", l?.keySet === true, l ?? live.error?.message);
  if (!functionsLocal) check("coach: OpenAI answers the coach model (credit on the account)", l?.ok === true, l ?? live.error?.message);

  const anon = await createClient(url, publishable, { global: { fetch: functionsFetch } }).functions.invoke("coach", { body: { action: "status" } });
  check("coach: refuses signed-out callers", anon.error !== null);
}

/** POSTs a RevenueCat-shaped webhook event, as RevenueCat sends it: our fake RevenueCat. */
async function sendEvent(event: Record<string, unknown>, auth: string | null) {
  const res = await functionsFetch(`${url}/functions/v1/revenuecat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(auth === null ? {} : { Authorization: auth }) },
    body: JSON.stringify({ api_version: "1.0", event: { id: crypto.randomUUID(), environment: "SANDBOX", entitlement_ids: ["4core_plus"], store: "PLAY_STORE", ...event } }),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null };
}

const plusRow = async (id: string) => (await admin.from("plus_entitlements").select("active, product, period_end, store, will_renew, updated_at").eq("user_id", id).maybeSingle()).data;

async function revenueCatChecks() {
  const auth = process.env["REVENUECAT_WEBHOOK_AUTH"] ?? "";
  const g = await user("plus-g");
  const h = await user("plus-h");
  const T = Date.now();
  const month = 30 * 864e5;
  const purchase = { type: "INITIAL_PURCHASE", app_user_id: g.id, product_id: "plus:monthly", event_timestamp_ms: T, expiration_at_ms: T + month };

  const noAuth = await sendEvent(purchase, null);
  check("revenuecat: refuses without the Authorization header", noAuth.status === 401 || noAuth.status === 503, noAuth);
  const wrong = await sendEvent(purchase, "not-the-value");
  check("revenuecat: refuses a wrong Authorization value", wrong.status === 401 || wrong.status === 503, wrong);
  check("revenuecat: nothing written by a refused event", (await plusRow(g.id)) === null);
  if (!auth) {
    check("revenuecat: without REVENUECAT_WEBHOOK_AUTH in this run the rest is skipped", true);
    return;
  }

  // RevenueCat sends a retried event with the same id: the first and the repeat share one.
  const firstId = crypto.randomUUID();
  const bought = await sendEvent({ ...purchase, id: firstId }, auth);
  const r1 = await plusRow(g.id);
  check("revenuecat: a purchase gives Plus until the expiry", bought.status === 200 && r1?.active === true && r1.product === "plus:monthly" && r1.store === "play_store" && Date.parse(r1.period_end!) === T + month, { bought, r1 });
  check("revenuecat: the member reads their own row through the API", (await getPlusAccess(g.client)).tier === "plus");
  const again = await sendEvent({ ...purchase, id: firstId }, auth);
  check("revenuecat: the same event twice changes nothing", (again.body?.["outcomes"] as string[] | undefined)?.[0] === "older", again);
  const kept = (await admin.from("plus_events").select("type, product, store, event_at").eq("user_id", g.id)).data ?? [];
  check("revenuecat: the applied event is kept for a dispute, once", kept.length === 1 && kept[0]?.type === "INITIAL_PURCHASE" && kept[0]?.product === "plus:monthly" && kept[0]?.store === "play_store" && Date.parse(kept[0]!.event_at) === T, kept);
  const ownKept = await g.client.from("plus_events").select("type");
  check("revenuecat: the member can read their own kept events", !ownKept.error && (ownKept.data ?? []).length === 1, ownKept);
  const late = await sendEvent({ ...purchase, type: "EXPIRATION", event_timestamp_ms: T - 60_000 }, auth);
  check("revenuecat: an older event arriving late changes nothing", (await plusRow(g.id))?.active === true, late);
  await sendEvent({ ...purchase, type: "RENEWAL", event_timestamp_ms: T + 1000, expiration_at_ms: T + 2 * month }, auth);
  check("revenuecat: a renewal moves the end on", Date.parse((await plusRow(g.id))!.period_end!) === T + 2 * month);
  await sendEvent({ ...purchase, type: "CANCELLATION", cancel_reason: "UNSUBSCRIBE", event_timestamp_ms: T + 2000, expiration_at_ms: T + 2 * month }, auth);
  const cancelled = await plusRow(g.id);
  check("revenuecat: a cancellation keeps Plus to the end of the paid time, and says it won't renew", cancelled?.active === true && cancelled.will_renew === false, cancelled);
  await sendEvent({ ...purchase, type: "BILLING_ISSUE", event_timestamp_ms: T + 3000, expiration_at_ms: T + 2 * month }, auth);
  check("revenuecat: a billing issue keeps Plus in the grace period", (await plusRow(g.id))?.active === true);
  // The paid-for time already past, the store's grace period still running: Plus stays until the grace period ends.
  await sendEvent({ ...purchase, type: "BILLING_ISSUE", event_timestamp_ms: T + 3500, expiration_at_ms: T - 1000, grace_period_expiration_at_ms: T + 6 * 864e5 }, auth);
  const grace = await plusRow(g.id);
  const { data: graceCap } = await admin.rpc("ai_daily_cap", { p_user: g.id });
  check("revenuecat: in the grace period Plus and the 40 a day stay until it ends", grace?.active === true && Date.parse(grace.period_end!) === T + 6 * 864e5 && graceCap === 40, { grace, graceCap });
  await sendEvent({ ...purchase, type: "EXPIRATION", event_timestamp_ms: T + 4000, expiration_at_ms: T + 4000 }, auth);
  check("revenuecat: expiry ends Plus", (await plusRow(g.id))?.active === false);
  await sendEvent({ ...purchase, type: "RENEWAL", event_timestamp_ms: T + 5000, expiration_at_ms: T + month }, auth);
  await sendEvent({ ...purchase, type: "CANCELLATION", cancel_reason: "CUSTOMER_SUPPORT", event_timestamp_ms: T + 6000, expiration_at_ms: T + 6000 }, auth);
  check("revenuecat: a refund ends Plus at once", (await plusRow(g.id))?.active === false);

  // A transfer: the old owner loses Plus, the new one takes it over.
  await sendEvent({ ...purchase, type: "RENEWAL", event_timestamp_ms: T + 7000, expiration_at_ms: T + month }, auth);
  const moved = await sendEvent({ type: "TRANSFER", transferred_from: [g.id], transferred_to: [h.id], event_timestamp_ms: T + 8000, entitlement_ids: null }, auth);
  const gAfter = await plusRow(g.id);
  const hAfter = await plusRow(h.id);
  check("revenuecat: a transfer moves Plus to the new account", moved.status === 200 && gAfter?.active === false && hAfter?.active === true && Date.parse(hAfter.period_end!) === T + month, { moved, gAfter, hAfter });

  // A transfer from someone with no Plus (no row, or an anonymous id) leaves the new owner's own Plus alone.
  const k = await user("plus-k");
  const nobody = await user("plus-n");
  await sendEvent({ ...purchase, app_user_id: k.id, product_id: "plus:annual", event_timestamp_ms: T + 8100, expiration_at_ms: T + 12 * month }, auth);
  await sendEvent({ type: "TRANSFER", transferred_from: [nobody.id], transferred_to: [k.id], event_timestamp_ms: T + 8200, entitlement_ids: null }, auth);
  const kAfter = await plusRow(k.id);
  check("revenuecat: a transfer from a member with no Plus leaves the receiver's own Plus", kAfter?.active === true && kAfter.product === "plus:annual", kAfter);
  await sendEvent({ type: "TRANSFER", transferred_from: ["$RCAnonymousID:abc"], transferred_to: [k.id], event_timestamp_ms: T + 8300, entitlement_ids: null }, auth);
  const kAnon = await plusRow(k.id);
  const { data: kCap } = await admin.rpc("ai_daily_cap", { p_user: k.id });
  check("revenuecat: a transfer from an anonymous id leaves the receiver's own Plus", kAnon?.active === true && kCap === 40, { kAnon, kCap });

  // The fake RevenueCat REST answer wins for a test account that has one (as the real one does with the secret key).
  await admin.auth.admin.updateUserById(h.id, { app_metadata: { ...TEST_DATA, fake_revenuecat: "none" } });
  const checked = await sendEvent({ ...purchase, app_user_id: h.id, type: "RENEWAL", event_timestamp_ms: T + 9000, expiration_at_ms: T + month }, auth);
  check("revenuecat: RevenueCat's own answer wins over the event", checked.body?.["checked"] === true && (await plusRow(h.id))?.active === false, { checked, row: await plusRow(h.id) });

  const stranger = await sendEvent({ ...purchase, app_user_id: crypto.randomUUID() }, auth);
  check("revenuecat: an unknown member is answered and nothing is written", stranger.status === 200 && (stranger.body?.["outcomes"] as string[] | undefined)?.[0] === "unknown", stranger);
  const anon = await sendEvent({ ...purchase, app_user_id: "$RCAnonymousID:abc" }, auth);
  check("revenuecat: an anonymous id is ignored", anon.status === 200 && anon.body?.["ignored"] === "no-member", anon);
  const other = await sendEvent({ ...purchase, product_id: "cosmetic_neon", entitlement_ids: ["cosmetic_neon"] }, auth);
  check("revenuecat: other products are ignored", other.body?.["ignored"] === "not-plus", other);
  const test = await sendEvent({ type: "TEST", app_user_id: g.id }, auth);
  check("revenuecat: RevenueCat's test event is answered", test.status === 200 && test.body?.["ignored"] === "test", test);
  const junk = await functionsFetch(`${url}/functions/v1/revenuecat`, { method: "POST", headers: { Authorization: auth }, body: "not json" });
  check("revenuecat: a body that is not an event is refused", junk.status === 400);
}

// A 1 x 1 white JPEG.
const TINY_JPEG = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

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
console.log(`\n${results.length - failed}/${results.length} checks passed${functionsLocal ? " against functions served locally (secrets checks skipped)" : ""}. Test users deleted.`);
if (crashed || failed) process.exit(1);
