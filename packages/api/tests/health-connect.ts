// Check of Health Connect imports through packages/api, as the phone sends them: scale readings and workouts, the
// duplicate rules against Google Health and readings entered by hand, the under-18 rule, and disconnecting. Two test
// members (an adult and a 16-year-old) are made and deleted.
//
// Usage: bun packages/api/tests/health-connect.ts (or bun run local:test -- health-connect)
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import { healthConnectBatch, importedEntry } from "@4core/core/activity-sources";
import { TEST_DATA } from "@4core/core/moderation";
import { createFourCoreClient, connectHealthConnect, disconnectApp, importHealthConnect, saveBodyEntry } from "../src/index";
import { workoutToRows } from "../src/mappers";

const url = need("SUPABASE_URL");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const run = Date.now().toString(36);
const results: Array<[string, boolean, string | undefined]> = [];
const check = (name: string, pass: boolean, detail?: unknown) => results.push([name, pass, detail === undefined ? undefined : JSON.stringify(detail)]);

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const dayMs = 86_400_000;
const date = (daysAgo: number) => new Date(Date.now() - daysAgo * dayMs).toISOString().slice(0, 10);
const at = (daysAgo: number, hh: string) => `${date(daysAgo)}T${hh}:00Z`;
const empty = { sessions: [], sleeps: [], steps: [], restingHr: [], hrv: [] };

async function member(name: string, dob: string) {
  const email = `hc-${name}-${run}@example.com`;
  const password = `Hc-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: name, date_of_birth: dob } });
  if (error) throw error;
  const db = createFourCoreClient(url, need("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: e } = await db.auth.signInWithPassword({ email, password });
  if (e) throw e;
  return { id: data.user.id, db };
}

const weighIn = async (userId: string, day: string) => (await admin.from("weigh_ins").select("weight_kg, source").eq("user_id", userId).eq("weighed_on", day).maybeSingle()).data as { weight_kg: number; source: string } | null;
const bodyFat = async (userId: string, day: string) => (await admin.from("body_measurements").select("body_fat_pct, source").eq("user_id", userId).eq("measured_on", day).maybeSingle()).data as { body_fat_pct: number | null; source: string } | null;
const workouts = async (userId: string) => ((await admin.from("workouts").select("id, imported_from, cardio_sessions(source, external_id)").eq("user_id", userId)).data ?? []) as Array<{ id: string; imported_from: string | null; cardio_sessions: Array<{ source: string; external_id: string }> }>;

const ids: string[] = [];
try {
  const adult = await member("Adult", "1994-03-08");
  const youth = await member("Youth", `${new Date().getFullYear() - 16}-01-02`);
  ids.push(adult.id, youth.id);
  await connectHealthConnect(adult.db);
  await connectHealthConnect(youth.db);

  // Google Health already brought in day 3's reading on the server.
  await admin.from("weigh_ins").upsert({ user_id: adult.id, weighed_on: date(3), weight_kg: 80.2, source: "google_health" }, { onConflict: "user_id,weighed_on" });
  await admin.from("body_measurements").upsert({ user_id: adult.id, measured_on: date(3), body_fat_pct: 19.0, source: "google_health" }, { onConflict: "user_id,measured_on" });
  // Day 2 was entered by hand.
  await saveBodyEntry(adult.db, { date: date(2), weightKg: 79.9 });

  // Google Health also holds this morning's run (day 1), made the way the server makes it.
  const runStart = Date.parse(at(1, "07:00"));
  const google = importedEntry({ source: "Google Health", externalId: "g-run-1", kind: "run", startedAt: runStart, durationSec: 1800, distanceKm: 5, avgHr: 150, maxHr: 170, calories: 380, steps: 0, elevationGainM: null, title: null }, { id: crypto.randomUUID(), date: date(1), week: 1 });
  const rows = workoutToRows(google, adult.id, { id: google.id });
  await admin.from("workouts").insert({ ...rows.workout, imported_from: "Google Health" });
  await admin.from("workout_sets").insert(rows.sets);
  await admin.from("cardio_sessions").insert({ ...rows.cardio!, external_id: "g-run-1", started_at: new Date(runStart).toISOString() });

  const records = {
    ...empty,
    sessions: [
      // The same run, written into Health Connect by the watch app and again by a running app.
      { id: "hc-watch", exerciseType: 56, startTime: at(1, "07:00"), endTime: at(1, "07:30") },
      { id: "hc-app", exerciseType: 56, startTime: at(1, "07:00"), endTime: at(1, "07:29"), distanceM: 5000, avgHr: 150 },
      // A ride only Health Connect has (day 4).
      { id: "hc-ride", exerciseType: 8, startTime: at(4, "17:00"), endTime: at(4, "18:00"), distanceM: 24000 },
    ],
    weights: [{ time: at(3, "07:00"), kg: 80.2 }, { time: at(2, "07:00"), kg: 80.6 }, { time: at(4, "07:00"), kg: 81.0 }],
    bodyFat: [{ time: at(3, "07:00"), pct: 19.0 }, { time: at(4, "07:00"), pct: 19.6 }],
  };
  const batch = healthConnectBatch(records, 0);
  check("the two copies of the run in Health Connect become one", batch.activities.filter((a) => a.date === date(1)).length === 1, batch.activities.map((a) => a.activity.externalId));

  const first = await importHealthConnect(adult.db, batch);
  const w3 = await weighIn(adult.id, date(3));
  check("Google Health's reading is kept, not written over by Health Connect", w3?.source === "google_health" && Number(w3.weight_kg) === 80.2, w3);
  const f3 = await bodyFat(adult.id, date(3));
  check("Google Health's body fat is kept too", f3?.source === "google_health", f3);
  const w2 = await weighIn(adult.id, date(2));
  check("a reading entered by hand is never replaced", w2?.source === "manual" && Number(w2.weight_kg) === 79.9, w2);
  const w4 = await weighIn(adult.id, date(4));
  const f4 = await bodyFat(adult.id, date(4));
  check("a day only Health Connect has comes in, weight and body fat (adult)", w4?.source === "health_connect" && Number(w4.weight_kg) === 81 && f4?.source === "health_connect" && Number(f4.body_fat_pct) === 19.6, { w4, f4 });

  const mine = await workouts(adult.id);
  const runs = mine.filter((w) => w.cardio_sessions[0]?.external_id !== "hc-ride");
  check("the run is kept once, from Google Health", runs.length === 1 && runs[0]!.imported_from === "Google Health", mine.map((w) => [w.imported_from, w.cardio_sessions[0]?.external_id]));
  check("the ride only Health Connect has comes in", mine.some((w) => w.imported_from === "Health Connect" && w.cardio_sessions[0]?.external_id === "hc-ride"));
  check("the import counts what it did", first.inserted === 1 && first.skipped === 1, first);

  const again = await importHealthConnect(adult.db, batch);
  check("reading the same records again adds nothing", (await workouts(adult.id)).length === 2 && again.inserted === 0, again);

  // Strava writes its activities into Health Connect too. The Strava connection already brought in day 5's run.
  const stravaStart = Date.parse(at(5, "07:00"));
  const strava = importedEntry({ source: "Strava", externalId: "123456", kind: "run", startedAt: stravaStart, durationSec: 2400, distanceKm: 8, avgHr: 150, maxHr: 172, calories: 520, steps: 0, elevationGainM: null, title: "Morning run" }, { id: crypto.randomUUID(), date: date(5), week: 1 });
  const srows = workoutToRows(strava, adult.id, { id: strava.id });
  await admin.from("workouts").insert({ ...srows.workout, imported_from: "Strava" });
  await admin.from("workout_sets").insert(srows.sets);
  await admin.from("cardio_sessions").insert({ ...srows.cardio!, external_id: "123456", started_at: new Date(stravaStart).toISOString() });
  const stravaBatch = healthConnectBatch({
    ...empty,
    sessions: [
      { id: "s5", origin: "com.strava", exerciseType: 56, startTime: at(5, "07:00"), endTime: at(5, "07:40"), distanceM: 8000 },
      { id: "s6", origin: "com.strava", exerciseType: 56, startTime: at(6, "07:00"), endTime: at(6, "07:35"), distanceM: 7000 },
    ],
    weights: [{ origin: "com.strava", time: at(6, "07:00"), kg: 90 }],
  }, 0);
  const viaHc = await importHealthConnect(adult.db, stravaBatch);
  const withStrava = await workouts(adult.id);
  const day5 = withStrava.filter((w) => w.imported_from === "Strava" && w.cardio_sessions[0]?.external_id !== "hc:s6");
  check("Strava's run from both the connection and Health Connect is kept once, the connection's", day5.length === 1 && day5[0]!.cardio_sessions[0]?.external_id === "123456" && viaHc.skipped === 1, withStrava.map((w) => [w.imported_from, w.cardio_sessions[0]?.external_id]));
  const s6 = withStrava.find((w) => w.cardio_sessions[0]?.external_id === "hc:s6");
  check("a run Strava wrote into Health Connect is saved as Strava data", s6?.imported_from === "Strava" && s6.cardio_sessions[0]?.source === "Strava", s6);
  const s6Xp = s6 ? ((await admin.from("xp_events").select("id").eq("user_id", adult.id).eq("workout_id", s6.id)).data ?? []) : [];
  check("it earns no XP", s6Xp.length === 0, s6Xp);
  check("a weight Strava wrote is left out", (await weighIn(adult.id, date(6))) === null);

  // Under 18: weight comes in; body fat never does, even when Health Connect holds it.
  const youthBatch = healthConnectBatch({ ...empty, weights: [{ time: at(1, "07:00"), kg: 58.4 }], bodyFat: [{ time: at(1, "07:00"), pct: 16 }] }, 0);
  await importHealthConnect(youth.db, youthBatch);
  const yw = await weighIn(youth.id, date(1));
  const yf = await bodyFat(youth.id, date(1));
  check("under 18: the weight comes in", yw?.source === "health_connect" && Number(yw.weight_kg) === 58.4, yw);
  check("under 18: body fat is never saved", yf === null, yf);

  // Disconnecting deletes what Health Connect brought in, and nothing else.
  await disconnectApp(adult.db, "health_connect");
  const after = await workouts(adult.id);
  check("disconnect deletes Health Connect workouts, keeps Google Health's", after.filter((w) => w.imported_from !== "Strava").map((w) => w.imported_from).join() === "Google Health", after.map((w) => w.imported_from));
  check("disconnect deletes Strava's runs read from Health Connect, keeps the Strava connection's", after.filter((w) => w.imported_from === "Strava").map((w) => w.cardio_sessions[0]?.external_id).join() === "123456", after.map((w) => [w.imported_from, w.cardio_sessions[0]?.external_id]));
  check("disconnect deletes Health Connect readings", (await weighIn(adult.id, date(4))) === null && (await bodyFat(adult.id, date(4))) === null);
  check("disconnect keeps readings by hand and from Google Health", (await weighIn(adult.id, date(2)))?.source === "manual" && (await weighIn(adult.id, date(3)))?.source === "google_health");
} catch (e) {
  check("ran without errors", false, e instanceof Error ? e.message : e);
} finally {
  for (const id of ids) await admin.auth.admin.deleteUser(id);
}

for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail && !pass ? `  ${detail}` : ""}`);
const failed = results.filter(([, pass]) => !pass).length;
console.log(`\n${results.length - failed}/${results.length} Health Connect checks passed.${ids.length ? " Test users deleted." : ""}`);
if (failed) process.exit(1);
