// Live check of the game-sync edge function.
//
// 1. A fresh test user: logs earn XP through game-sync, a backdated log earns nothing, and signed-out callers are refused.
// 2. The seeded demo member (bun run db:seed): what game-sync saves equals what packages/core's replay gives for the
//    same rows at the same moment.
//
// Usage: bun packages/api/tests/game-sync.ts
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, and optionally SEED_EMAIL.
import { createClient } from "@supabase/supabase-js";
import { REPLAY_BADGES, replayGame, replayInputFromRows, type ReplayRows } from "@4core/core/game-replay";
import { createFourCoreClient, syncGame, type Db } from "../src/index";

const url = need("SUPABASE_URL");
const publishable = need("SUPABASE_PUBLISHABLE_KEY");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const seedEmail = process.env["SEED_EMAIL"] ?? "jake.demo@example.com";
const run = Date.now().toString(36);
const results: Array<[string, boolean, string | undefined]> = [];
const check = (name: string, pass: boolean, detail?: unknown) => results.push([name, pass, detail === undefined ? undefined : JSON.stringify(detail)]);
const users: string[] = [];

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const newClient = (): Db => createFourCoreClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });

/** Signs in as an existing user without their password, using a one-time link token made with the secret key. */
async function signInAs(email: string): Promise<Db> {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  const db = newClient();
  const { error: e } = await db.auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "magiclink" });
  if (e) throw e;
  return db;
}

async function rowsFor(userId: string): Promise<ReplayRows> {
  const all = async <T>(table: string, columns: string): Promise<T[]> => {
    const out: T[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from(table).select(columns).eq("user_id", userId).order("created_at").order("id").range(from, from + 999);
      if (error) throw error;
      out.push(...(data as T[]));
      if (data.length < 1000) return out;
    }
  };
  const { data: profile } = await admin.from("profiles").select("sex, height_cm, weight_kg, activity, diet, goal, training_days, date_of_birth").eq("id", userId).single();
  const { data: game } = await admin.from("game_state").select("league_tier").eq("user_id", userId).single();
  return {
    profile,
    leagueTier: game?.league_tier ?? null,
    foods: await all("food_logs", "id, logged_on, meal, kind, protein, qty, created_at"),
    water: await all("water_logs", "id, logged_on, amount_ml, created_at"),
    workouts: await all("workouts", "id, performed_on, prs, volume_kg, created_at"),
  };
}

async function freshUser() {
  const email = `gs-${run}@example.com`;
  const password = `Gs-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { first_name: "Sync", date_of_birth: "1992-06-01" } });
  if (error) throw error;
  users.push(data.user.id);
  const db = newClient();
  const { error: e } = await db.auth.signInWithPassword({ email, password });
  if (e) throw e;
  const id = data.user.id;
  const today = new Date().toISOString().slice(0, 10);
  const lastWeek = new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10);

  const signedOut = await newClient().functions.invoke("game-sync", { body: {} });
  check("refuses signed-out callers", signedOut.error !== null);

  // Logged for five days ago, and trying to claim it was recorded then. The server stamps it now, so no XP.
  await db.from("food_logs").insert({ user_id: id, logged_on: lastWeek, logged_time: "08:00", meal: "breakfast", name: "Oats", serving_label: "40 g", protein: 10, created_at: `${lastWeek}T08:00:00Z` });
  const stale = await syncGame(db);
  check("a log backdated past 24 hours earns no XP or streak", stale.xp === 0 && stale.streakDays === 0, stale);

  await db.from("food_logs").insert({ user_id: id, logged_on: today, logged_time: "12:00", meal: "lunch", name: "Chicken", serving_label: "150 g", protein: 40 });
  const fresh = await syncGame(db);
  check("a meal today earns 10 XP and a 1-day streak", fresh.xp === 10 && fresh.streakDays === 1 && fresh.gameState.xp === 10, fresh);

  // Asking twice gives the same answer: nothing is awarded twice.
  const again = await syncGame(db);
  const { count } = await admin.from("xp_events").select("id", { count: "exact", head: true }).eq("user_id", id);
  check("sync is idempotent", again.xp === 10 && count === 1, { xp: again.xp, count });

  // A forged body changes nothing.
  const forged = await db.functions.invoke("game-sync", { body: { xp: 999999, streakDays: 500 } });
  check("ignores anything the client sends", forged.data?.xp === 10 && forged.data?.streakDays === 1, forged.data);
}

async function seededUser() {
  let userId: string | null = null;
  for (let page = 1; !userId; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    userId = data.users.find((u) => u.email === seedEmail)?.id ?? null;
    if (data.users.length < 200) break;
  }
  if (!userId) throw new Error(`${seedEmail} not found. Run bun run db:seed first.`);
  const db = await signInAs(seedEmail);

  const server = await syncGame(db);
  const core = replayGame(replayInputFromRows(await rowsFor(userId), server.nowMs));
  const { ledger, ...summary } = core;
  const { nowMs: _now, xpEvents, gameState, ...serverSummary } = server;
  check("seeded member: game-sync result equals packages/core", JSON.stringify(serverSummary) === JSON.stringify(summary), { server: serverSummary, core: summary });
  check("seeded member: the member has XP, a streak and badges", core.xp > 0 && core.streakDays > 0 && core.badges.length > 0, summary);

  const g = gameState;
  check(
    "seeded member: saved game_state equals packages/core",
    g.xp === core.xp && g.level === core.level && g.weekly_xp === core.weeklyXp && g.streak_days === core.streakDays && g.best_streak === core.bestStreak &&
      g.active_days === core.activeDays && g.milestone_days === core.milestoneDays && g.freezes === core.freezes && g.freeze_earn_progress === core.freezeEarnProgress &&
      g.streak_last_secured_on === core.streakLastSecuredOn,
    { saved: g, core: summary },
  );

  const { data: events } = await admin.from("xp_events").select("type, xp, event_on").eq("user_id", userId);
  const key = (e: { type: string; xp: number; date: string }) => `${e.date}|${e.type}|${e.xp}`;
  const savedLedger = (events ?? []).map((e) => key({ type: e.type, xp: e.xp, date: e.event_on })).sort();
  const coreLedger = ledger.map(key).sort();
  check("seeded member: saved xp_events equal the core ledger", xpEvents === ledger.length && JSON.stringify(savedLedger) === JSON.stringify(coreLedger), { saved: savedLedger.length, core: coreLedger.length });

  const { data: badges } = await admin.from("user_badges").select("badges(code)").eq("user_id", userId);
  const codes = (badges ?? []).map((b) => (b.badges as unknown as { code: string }).code).filter((c) => (REPLAY_BADGES as readonly string[]).includes(c)).sort();
  check("seeded member: saved badges equal packages/core", JSON.stringify(codes) === JSON.stringify(core.badges), { saved: codes, core: core.badges });

  const { data: league } = await admin.from("league_members").select("weekly_xp, leagues(week_key, tier)").eq("user_id", userId);
  const thisWeek = (league ?? []).find((m) => (m.leagues as unknown as { week_key: string }).week_key === core.weekKey);
  check("seeded member: league XP this week equals packages/core", thisWeek?.weekly_xp === core.weeklyXp, { saved: thisWeek, core: core.weeklyXp });
}

let crashed = false;
try {
  await freshUser();
  await seededUser();
} catch (e) {
  crashed = true;
  console.error(e);
} finally {
  for (const id of users) await admin.auth.admin.deleteUser(id);
}
for (const [name, pass, detail] of results) console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !detail ? "" : `\n      ${detail}`}`);
const failed = results.filter((r) => !r[1]).length;
console.log(`\n${results.length - failed}/${results.length} game-sync checks passed.`);
if (crashed || failed > 0) process.exit(1);
