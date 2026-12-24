// Live check of the workout logger through packages/api: a fresh test user saves a workout set by set while it is
// live (and replays a save, as a queued write would), proves a live workout earns nothing, finishes it, and game-sync
// counts it. Also checks auto-finish, feedback, history and that a second live workout closes the first.
// The user is deleted after.
//
// Usage: bun packages/api/tests/workouts.ts
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import type { WorkoutEntry } from "@4core/core/programmes";
import type { CardioSummary } from "@4core/core/tracking";
import {
  createFourCoreClient, discardLiveWorkout, finishWorkout, getGameState, getLiveWorkout, getWorkoutXp, listSessionFeedback, listWorkoutHistory, listWorkoutHistoryPage, saveWorkout, getWorkout,
  listWorkouts, saveLiveWorkout, saveSessionFeedback, syncGame,
  deleteCustomExercise, deleteTemplate, listCustomExercises, listExerciseMuscles, listTemplates, saveCustomExercise, saveTemplate,
  getActivePlan, goalConfigOf, goalStampOf, refreshGoalPlan, saveGoalPlan,
} from "../src/index";
import { addDays } from "@4core/core/goal-phases";
import { goalPlanState } from "@4core/core/goal-plans";
import { ownSessionEntry } from "@4core/core/own-sessions";
import { exerciseById } from "@4core/core/exercises";
import { builtInMuscleRows, exerciseMuscleWeights } from "@4core/core/muscle-regions";
import { strengthStandardRows } from "@4core/core/strength-standards";
import { listStrengthStandards } from "../src/progress";
import { TEST_DATA } from "@4core/core/moderation";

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

const d = new Date();
const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const t0 = Date.now() - 50 * 60_000;
const min = (n: number) => t0 + n * 60_000;

function workout(id: string, sets: WorkoutEntry["exercises"][number]["sets"]): WorkoutEntry {
  return {
    id, date: today, week: 1, programmeId: "tailored-upper-lower", dayId: "tailored-upper-lower-0", title: "Upper A",
    durationMin: 0, volumeKg: 0, prs: [], startedAt: t0,
    exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, restSec: 150, note: "Elbows in", sets }],
  };
}

let userId: string | null = null;
try {
  const email = `workouts-${run}@example.com`;
  const password = `Workouts-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Lift", date_of_birth: "1993-03-14" } });
  if (error) throw error;
  userId = data.user.id;
  const db = createFourCoreClient(url, need("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: e } = await db.auth.signInWithPassword({ email, password });
  if (e) throw e;

  const id = crypto.randomUUID();
  const warmup = { weightKg: 40, reps: 10, rpe: 5, done: true, setType: "warmup" as const, completedAt: min(2) };
  const first = { weightKg: 80, reps: 8, rpe: 8, done: true, setType: "working" as const, completedAt: min(5) };
  const second = { weightKg: 80, reps: 8, rpe: 8, done: true, setType: "working" as const, startedAt: min(8), completedAt: min(9), restSeconds: 180 };

  await saveLiveWorkout(db, workout(id, [warmup]));
  await saveLiveWorkout(db, workout(id, [warmup, first]));
  await saveLiveWorkout(db, workout(id, [warmup, first])); // a queued save replayed
  const live = await getLiveWorkout(db);
  check("a live workout keeps every ticked set once", live?.id === id && live.exercises[0]?.sets.length === 2, live?.exercises[0]?.sets.length);
  check("set timing and warm-ups survive the round trip", live?.exercises[0]?.sets[0]?.setType === "warmup" && live.exercises[0]?.sets[1]?.completedAt === min(5) && live.exercises[0]?.sets[1]?.startedAt === undefined);
  check("live workouts stay out of the week's list", (await listWorkouts(db, today, today)).length === 0);
  const before = await syncGame(db);
  check("a live workout earns nothing", before.xp === 0 && before.badges.length === 0, before.xp);

  const finished = await finishWorkout(db, { ...workout(id, [warmup, first, second]), durationMin: 9, volumeKg: 1280, finishedAt: min(9), prs: ["Barbell bench press 80 kg × 8"] });
  check("finishing keeps the same workout", finished.id === id && finished.finishedAt === min(9) && finished.exercises[0]?.sets.length === 3);
  check("measured rest and set time are saved", finished.exercises[0]?.sets[2]?.restSeconds === 180 && finished.exercises[0]?.sets[2]?.startedAt === min(8), finished.exercises[0]?.sets[2]);
  check("the note rides with the exercise", finished.exercises[0]?.note === "Elbows in");
  check("no live workout is left", (await getLiveWorkout(db)) === null);
  const game = await getGameState(db);
  check("game-sync counts the finished workout", game.xp > 0, game.xp);
  const xp = await getWorkoutXp(db, id);
  check("the workout knows the XP it earned", xp >= 50 && xp <= game.xp, { xp, total: game.xp });
  check("the week's list has it", (await listWorkouts(db, today, today)).length === 1);

  // Finished early: 2 of 20 planned working sets earns 5 XP of 50, and the warm-up does not count.
  const early = crypto.randomUUID();
  const earlySaved = await finishWorkout(db, { ...workout(early, [warmup, first, second]), plannedSets: 20, durationMin: 9, volumeKg: 1280, finishedAt: min(12) });
  check("planned sets are saved with the workout", earlySaved.plannedSets === 20, earlySaved.plannedSets);
  const earlyXp = await admin.from("xp_events").select("xp").eq("user_id", userId!).eq("workout_id", early).eq("type", "workout_finished");
  check("an early finish earns XP for the sets done", earlyXp.data?.length === 1 && earlyXp.data[0]?.xp === 5, earlyXp.data ?? earlyXp.error?.message);

  // Custom exercises and templates round-trip, private to the member.
  const custom = await saveCustomExercise(db, { name: "Prowler Drive", primaryMuscles: ["quadriceps", "gluteal"], secondaryMuscles: ["calves"], equipment: "machine", kind: "distance" });
  const customs = await listCustomExercises(db);
  check("a custom exercise saves and lists", custom.id.startsWith("custom-") && custom.unit === "metres" && customs.some((e) => e.id === custom.id), customs.map((e) => e.name));
  const renamed = await saveCustomExercise(db, { name: "Prowler Push", primaryMuscles: ["quadriceps"], secondaryMuscles: ["adductor"], equipment: "machine", kind: "weight_reps" }, custom.id);
  check("a custom exercise can be edited", renamed.id === custom.id && renamed.name === "Prowler Push" && renamed.trackingType === "strength");
  const muscles = await listExerciseMuscles(db);
  const expected: Record<string, Array<{ region: string; weight: number }>> = {};
  for (const r of builtInMuscleRows()) (expected[r.exercise_id] ??= []).push({ region: r.region, weight: r.weight });
  const builtInIds = Object.keys(expected);
  const drift = builtInIds.filter((id) => JSON.stringify(muscles[id]) !== JSON.stringify(exerciseMuscleWeights(exerciseById(id)!)));
  const extra = Object.keys(muscles).filter((id) => !id.startsWith("custom-") && !expected[id]);
  check("built-in muscle weights in the database match packages/core", drift.length === 0 && extra.length === 0, { drift: drift.length, extra: extra.length, ids: [...drift, ...extra].slice(0, 20) });
  const standards = await listStrengthStandards(db);
  const key = (r: { lift: string; sex: string; age_band: string; bodyweight_band: number }) => `${r.lift}/${r.sex}/${r.age_band}/${r.bodyweight_band}`;
  const dbStandards = new Map(standards.map((r) => [key(r), [Number(r.intermediate), Number(r.advanced), Number(r.elite)].join()]));
  const coreStandards = strengthStandardRows();
  const standardDrift = coreStandards.filter((r) => dbStandards.get(key(r)) !== [r.intermediate, r.advanced, r.elite].join());
  check("strength standards in the database match packages/core", standards.length === coreStandards.length && standardDrift.length === 0, { rows: standards.length, drift: standardDrift.slice(0, 3) });
  check("a custom exercise's muscle weights follow its edits", JSON.stringify(muscles[custom.id]) === JSON.stringify([{ region: "quadriceps", weight: 1 }, { region: "adductor", weight: 0.5 }]), muscles[custom.id]);
  const template = await saveTemplate(db, { name: "Leg day", exercises: [{ id: custom.id, name: "Prowler Push", sets: 3, reps: "8-12", targetRpe: 8, restSec: 90, isLower: true, alternatives: [] }] });
  const edited = await saveTemplate(db, { id: template.id, name: "Leg day 2", exercises: [...template.exercises, { id: "back-squat", name: "Back squat", sets: 4, reps: "5-8", targetRpe: 8, restSec: 150, isLower: true, alternatives: [] }] });
  const templates = await listTemplates(db);
  check("a template saves, edits and lists", edited.id === template.id && templates.length === 1 && templates[0]?.name === "Leg day 2" && templates[0]?.exercises.length === 2, templates);
  await deleteTemplate(db, template.id);
  await deleteCustomExercise(db, custom.id);
  check("templates and custom exercises delete", (await listTemplates(db)).length === 0 && (await listCustomExercises(db)).length === 0);
  check("a deleted custom exercise takes its muscle weights with it", !(await listExerciseMuscles(db, [custom.id]))[custom.id]);

  // Auto-finish at the last set.
  const idle = crypto.randomUUID();
  await saveLiveWorkout(db, workout(idle, [{ ...first, completedAt: min(20) }]));
  const auto = await finishWorkout(db, { ...workout(idle, [{ ...first, completedAt: min(20) }]), finishedAt: min(20), autoFinished: true, durationMin: 20, volumeKg: 640 });
  check("an idle workout is auto-finished at its last set", auto.autoFinished === true && auto.finishedAt === min(20));

  // A second live workout closes a stale one: finished at its last set, or dropped when it has none.
  const stale = crypto.randomUUID();
  await saveLiveWorkout(db, workout(stale, [{ ...first, completedAt: min(30) }]));
  const fresh = crypto.randomUUID();
  await saveLiveWorkout(db, workout(fresh, []));
  const history = await listWorkoutHistory(db);
  check("a stale live workout is closed at its last set", history.some((w) => w.id === stale && w.autoFinished && w.finishedAt === min(30)), history.map((w) => [w.id === stale, w.autoFinished]));
  check("the newest live workout is the live one", (await getLiveWorkout(db))?.id === fresh);
  await discardLiveWorkout(db, fresh);
  check("a live workout can be discarded", (await getLiveWorkout(db)) === null);
  await discardLiveWorkout(db, id);
  check("discard never touches a finished workout", (await listWorkoutHistory(db)).some((w) => w.id === id));

  await saveSessionFeedback(db, { workoutId: id, dayId: "tailored-upper-lower-0", date: today, feeling: "hard" });
  await saveSessionFeedback(db, { workoutId: id, dayId: "tailored-upper-lower-0", date: today, feeling: "easy" });
  const feedback = await listSessionFeedback(db);
  check("feedback is one answer per workout, the latest", feedback.length === 1 && feedback[0]?.feeling === "easy" && feedback[0]?.workoutId === id, feedback);

  // An event plan: saved with its goal, date and phase, rebuilt after a missed week, and an own boxing class counted.
  const back = (n: number) => addDays(today, -n);
  const config = { goal: "boxing-camp" as const, eventDate: addDays(today, 56), startDate: back(14), days: 2, kit: [], ownDays: [2, 4], preferences: { experience: "intermediate" as const, equipment: "gym" as const, minutes: 60, injuries: [] }, age: 30 };
  const plan = await saveGoalPlan(db, { ...config, startDate: today }, { today, workouts: [], preferences: { equipment: "gym" } });
  const active = await getActivePlan(db);
  check("an event plan saves with its goal, date and phase", active?.plan.id === plan.plan.id && active.plan.goal_type === "boxing-camp" && active.plan.event_date === config.eventDate && active.plan.phase === "base", active?.plan);
  check("its sessions read back", JSON.stringify(active?.programme.days) === JSON.stringify(plan.programme.days), active?.programme.days.map((x) => x.title));
  check("its setup reads back", goalConfigOf(active!.plan)?.ownDays.join() === "2,4" && goalStampOf(active!.plan) !== null);
  const moved = goalPlanState(config, [], today);
  const refreshed = await refreshGoalPlan(db, active!, moved);
  check("a missed week rebuilds the same plan", moved.week.missedBefore >= 1 && refreshed.plan.id === plan.plan.id && goalStampOf(refreshed.plan) === moved.stamp && refreshed.programme.days.length === moved.programme.days.length, { missed: moved.week.missedBefore, days: refreshed.programme.days.length });
  const boxing = ownSessionEntry({ id: crypto.randomUUID(), exerciseId: "sport-boxing", title: "Boxing class", minutes: 60, effort: "hard", date: today, now: Date.now(), programme: refreshed.programme, day: refreshed.programme.days.find((x) => x.id === "own-2") ?? null, week: 1 });
  const logged = await finishWorkout(db, boxing);
  check("a boxing class counts for the plan", logged.programmeId === refreshed.programme.id && logged.dayId === "own-2" && logged.durationMin === 60 && logged.exercises[0]?.sets[0]?.reps === 60, logged);

  // A finish with cardio (a GPS run) saves its distance, splits and route, and a replayed finish keeps one row.
  const runCardio: CardioSummary = { trackingType: "cardio", distanceKm: 1.02, durationSec: 260, avgPaceSecKm: 255, avgHr: 0, maxHr: 0, heartRateZones: [0, 0, 0, 0, 0], steps: 0, calories: 0, splits: [{ km: 1, timeSec: 255, paceSecKm: 255, unit: "km" }], route: [[51.5, -0.12], [51.501, -0.121]], source: "GPS", activity: "run", elevationGainM: 4 };
  const gpsRun = { ...ownSessionEntry({ id: crypto.randomUUID(), exerciseId: "run-minutes", title: "Run", minutes: 5, effort: "steady", date: today, now: Date.now(), programme: null, day: null, week: 1 }), cardio: runCardio };
  await finishWorkout(db, gpsRun);
  const ranTwice = await finishWorkout(db, gpsRun);
  const { data: cardioRows = [] } = await db.from("cardio_sessions").select("*").eq("workout_id", gpsRun.id);
  check("a run's cardio saves with the finish, once after a replay", cardioRows?.length === 1 && cardioRows[0]?.source === "GPS" && Number(cardioRows[0]?.distance_km) === 1.02 && Array.isArray(cardioRows[0]?.route) && cardioRows[0]?.elevation_gain_m === 4 && ranTwice.cardio?.distanceKm === 1.02, cardioRows);

  // A GPS session short of its plan session (under 80%) keeps the share it reached, for partial credit in game-sync.
  const shortRun = { ...gpsRun, id: crypto.randomUUID(), targetShare: 0.204 };
  const savedShort = await finishWorkout(db, shortRun);
  const { data: shortRow } = await db.from("workouts").select("target_share").eq("id", shortRun.id).single();
  check("a short GPS session keeps its share of the plan session", Number(shortRow?.target_share) === 0.204 && savedShort.targetShare === 0.204 && ranTwice.targetShare === undefined, shortRow);

  // Train > History pages through every workout: seeded past one page, with six workouts sharing a day and a finish
  // time (more than a page of them, so a page must end inside the tie), and workouts saved between pages.
  const ago = (n: number) => addDays(today, -n);
  const tieAt = Date.parse(`${ago(20)}T07:30:00.000Z`);
  const seeded: Array<[string, number]> = [...Array.from({ length: 6 }, () => [ago(20), tieAt] as [string, number]), ...[3, 9, 14, 41, 60, 95].map((n) => [ago(n), Date.parse(`${ago(n)}T18:00:00.000Z`)] as [string, number])];
  // A finished workout on a past day: started half an hour before it finished, its one set done a minute before.
  const done = (date: string, finishedAt: number): WorkoutEntry => ({ ...workout(crypto.randomUUID(), [{ ...first, completedAt: finishedAt - 60_000 }]), date, startedAt: finishedAt - 30 * 60_000, finishedAt, durationMin: 30, volumeKg: 640 });
  for (const [date, finishedAt] of seeded) await saveWorkout(db, done(date, finishedAt), { sync: false });
  const snapshot = await listWorkoutHistory(db, 1000);
  const PAGE = 5;
  const firstPage = await listWorkoutHistoryPage(db, { limit: PAGE });
  check("the first page is the newest workouts, as listWorkoutHistory reads them", JSON.stringify(firstPage.workouts.map((w) => w.id)) === JSON.stringify(snapshot.slice(0, PAGE).map((w) => w.id)) && JSON.stringify((await listWorkoutHistory(db, PAGE)).map((w) => w.id)) === JSON.stringify(firstPage.workouts.map((w) => w.id)));
  check("the first page counts every finished workout", firstPage.total === snapshot.length && snapshot.length > 2 * PAGE, { total: firstPage.total, snapshot: snapshot.length });
  // Saved while the member reads: one newer than everything, one older than everything, and a live one.
  const newest = await saveWorkout(db, done(today, Date.now()), { sync: false });
  const oldest = await saveWorkout(db, done(ago(400), Date.parse(`${ago(400)}T09:00:00.000Z`)), { sync: false });
  const liveOld = crypto.randomUUID();
  await saveLiveWorkout(db, { ...workout(liveOld, [first]), date: ago(50) });
  const pages = [firstPage];
  while (pages.at(-1)!.next && pages.length < 50) pages.push(await listWorkoutHistoryPage(db, { after: pages.at(-1)!.next, limit: PAGE }));
  const read = pages.flatMap((p) => p.workouts.map((w) => w.id));
  const expectedIds = (await listWorkoutHistory(db, 1000)).map((w) => w.id).filter((x) => x !== newest.id);
  check("paging reads every finished workout once, in order, with no gap", JSON.stringify(read) === JSON.stringify(expectedIds) && new Set(read).size === read.length, { read: read.length, expected: expectedIds.length });
  check("a workout saved above the pages read does not repeat or push one out", !read.includes(newest.id) && snapshot.every((w) => read.includes(w.id)));
  check("a workout saved further back is found when its page is read", read.at(-1) === oldest.id);
  check("a live workout never appears in a page", !read.includes(liveOld));
  check("only the last page has no next, and later pages are not counted again", pages.slice(0, -1).every((p) => p.next !== null) && pages.at(-1)!.next === null && pages.slice(1).every((p) => p.total === null), pages.map((p) => p.workouts.length));
  // A workout left open after the list dropped back to its first page is read on its own, finished only.
  check("a finished workout reads by id, a live one does not", (await getWorkout(db, oldest.id))?.id === oldest.id && (await getWorkout(db, liveOld)) === null && (await getWorkout(db, crypto.randomUUID())) === null);
  await discardLiveWorkout(db, liveOld);
} catch (error) {
  check("ran without errors", false, String(error));
} finally {
  if (userId) {
    const { error } = await admin.auth.admin.deleteUser(userId);
    console.log(`Test user deleted: ${error ? `NO (${error.message})` : "yes"}`);
  }
}

for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !detail ? "" : `  ${detail}`}`);
if (results.some(([, pass]) => !pass)) process.exit(1);
