// Rebuilds a member's game state from what they logged. The server runs this (supabase/functions/game-sync) so
// XP, level, streak, freezes, badges and weekly XP never come from the client.
//
// The replay walks every log in the order it was recorded and applies the same rules as the app store:
// awardXp for XP and its limits, secureStreakDay for streaks, freezes and milestones, reconcileStreak for missed
// days. Each step runs at the time the row was recorded, so a log backdated by more than 24 hours earns nothing,
// exactly as it would in the app.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import {
  awardXp,
  dateKeyFrom,
  effectiveStreakDate,
  freshUserGameState,
  isoWeekKey,
  levelFromXp,
  reconcileStreak,
  secureStreakDay,
  type GameState,
  type LeagueTier,
  type XpEvent,
  type XpLedgerEntry,
} from "./game.ts";
import { computeTargets, type UserProfile } from "./goals.ts";
import { CAN_FLUID_ML } from "./cores.ts";

/** One food log. protein is the entry total (already multiplied by qty). */
export type ReplayFood = {
  id: string;
  date: string;
  meal: string;
  kind: "food" | "4core" | "drink" | string;
  protein: number;
  qty: number;
  recordedAt: number;
};

export type ReplayWater = { id: string; date: string; ml: number; recordedAt: number };

export type ReplayWorkout = { id: string; date: string; prs: number; volumeKg: number; recordedAt: number };

export type ReplayInput = {
  profile: UserProfile;
  age: number;
  under16?: boolean;
  foods: ReplayFood[];
  water: ReplayWater[];
  workouts: ReplayWorkout[];
  /** The time of the sync. Missed days up to this moment are applied. */
  nowMs: number;
  /** League tier is decided by the weekly league job, not the replay. It is carried through unchanged. */
  leagueTier?: LeagueTier;
};

export type GameSnapshot = {
  xp: number;
  level: number;
  weeklyXp: number;
  weekKey: string;
  activeDays: number;
  streakDays: number;
  bestStreak: number;
  milestoneDays: number;
  streakLastSecuredOn: string | null;
  freezes: number;
  freezeEarnProgress: number;
  leagueTier: LeagueTier;
  /** Sorted badge codes. */
  badges: string[];
  /** Every XP award, oldest first. Not capped at 200 like the in-app ledger. */
  ledger: XpLedgerEntry[];
};

/** Badges the replay decides. Badges outside this list (social, explorer, group leader) come from other features. */
export const REPLAY_BADGES = [
  "consistency-7",
  "consistency-30",
  "consistency-100",
  "consistency-365",
  "strength-first",
  "strength-10",
  "strength-pr",
  "strength-volume",
  "fuel-protein-3",
  "fuel-protein-7",
  "fuel-water-7",
] as const;

/** Workout and fuel badge thresholds, matching BADGES in game.ts. */
export function activityBadges(input: { workouts: number; prs: number; volumeKg: number; proteinDays: number; waterDays: number }): string[] {
  const out: string[] = [];
  if (input.workouts >= 1) out.push("strength-first");
  if (input.workouts >= 10) out.push("strength-10");
  if (input.prs >= 3) out.push("strength-pr");
  if (input.volumeKg >= 25_000) out.push("strength-volume");
  if (input.proteinDays >= 3) out.push("fuel-protein-3");
  if (input.proteinDays >= 7) out.push("fuel-protein-7");
  if (input.waterDays >= 7) out.push("fuel-water-7");
  return out;
}

type Step =
  | { kind: "food"; at: number; order: 0; item: ReplayFood }
  | { kind: "water"; at: number; order: 1; item: ReplayWater }
  | { kind: "workout"; at: number; order: 2; item: ReplayWorkout };

export function replayGame(input: ReplayInput): GameSnapshot {
  const steps: Step[] = [
    ...input.foods.map((item): Step => ({ kind: "food", at: item.recordedAt, order: 0, item })),
    ...input.water.map((item): Step => ({ kind: "water", at: item.recordedAt, order: 1, item })),
    ...input.workouts.map((item): Step => ({ kind: "workout", at: item.recordedAt, order: 2, item })),
  ]
    .filter((s) => s.at <= input.nowMs)
    .sort((a, b) => a.at - b.at || a.order - b.order || (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0));

  const under16 = Boolean(input.under16);
  let state: GameState = freshUserGameState(steps[0]?.at ?? input.nowMs);
  const ledger = new Map<string, XpLedgerEntry>();
  const foodsSoFar: ReplayFood[] = [];
  const waterSoFar: ReplayWater[] = [];
  const workoutsSoFar: ReplayWorkout[] = [];
  const proteinDays = new Set<string>();
  const waterDays = new Set<string>();

  const collect = () => {
    for (const e of state.xpLedger) if (!ledger.has(e.id)) ledger.set(e.id, e);
  };
  const award = (event: XpEvent, at: number) => {
    const res = awardXp(state, event, at);
    state = res.state;
    collect();
    return res.awarded;
  };
  // The app secures the day the member logs on. A backfill for an earlier day does not secure today.
  const secure = (date: string, at: number) => {
    if (date !== effectiveStreakDate(at, state.dayOffset)) return;
    state = secureStreakDay(state, { under16, nowMs: at }).state;
    collect();
  };
  const isTrainingDay = (date: string) => workoutsSoFar.some((w) => w.date === date);

  for (const step of steps) {
    state = reconcileStreak(state, step.at);

    if (step.kind === "food") {
      const f = step.item;
      foodsSoFar.push(f);
      // Cans never earn XP, but count towards protein and fluid.
      if (f.kind === "4core") continue;
      award({ id: `meal-${f.id}`, type: "meal_logged", label: "Meal logged", date: f.date }, step.at);
      const today = foodsSoFar.filter((l) => l.date === f.date);
      const protein = today.reduce((sum, l) => sum + l.protein, 0);
      const targets = computeTargets(input.profile, input.age, isTrainingDay(f.date));
      if (protein >= targets.protein && award({ id: `protein-${f.date}`, type: "protein_target_hit", label: "Protein target hit", date: f.date }, step.at) > 0) {
        proteinDays.add(f.date);
      }
      const mealSlots = new Set(today.filter((l) => l.kind === "food").map((l) => l.meal));
      if (mealSlots.size >= 3) award({ id: `foodlog-${f.date}`, type: "food_log_complete", label: "Full day logged", date: f.date }, step.at);
      secure(f.date, step.at);
    } else if (step.kind === "water") {
      const w = step.item;
      waterSoFar.push(w);
      const water = waterSoFar.filter((x) => x.date === w.date).reduce((sum, x) => sum + x.ml, 0);
      const canFluid = foodsSoFar.filter((l) => l.date === w.date && l.kind === "4core").reduce((sum, l) => sum + l.qty * CAN_FLUID_ML, 0);
      const targets = computeTargets(input.profile, input.age, isTrainingDay(w.date));
      if (water + canFluid >= targets.waterMl) {
        if (award({ id: `water-${w.date}`, type: "water_target_hit", label: "Water target hit", date: w.date }, step.at) > 0) waterDays.add(w.date);
        secure(w.date, step.at);
      }
    } else {
      const wk = step.item;
      workoutsSoFar.push(wk);
      award({ id: `workout-${wk.id}`, type: "workout_finished", label: "Workout finished", date: wk.date, workoutId: wk.id }, step.at);
      for (let i = 0; i < Math.min(3, wk.prs); i += 1) {
        award({ id: `pr-${wk.id}-${i}`, type: "new_pr", workoutId: wk.id, label: "New personal record", date: wk.date }, step.at);
      }
      secure(wk.date, step.at);
    }
  }

  state = reconcileStreak(state, input.nowMs);

  const earned = activityBadges({
    workouts: workoutsSoFar.length,
    prs: workoutsSoFar.reduce((sum, w) => sum + w.prs, 0),
    volumeKg: workoutsSoFar.reduce((sum, w) => sum + w.volumeKg, 0),
    proteinDays: proteinDays.size,
    waterDays: waterDays.size,
  });
  const badges = [...new Set([...state.badges, ...earned])].filter((b) => (REPLAY_BADGES as readonly string[]).includes(b)).sort();

  const entries = [...ledger.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const weekKey = isoWeekKey(dateKeyFrom(input.nowMs, 0));
  return {
    xp: state.xp,
    level: levelFromXp(state.xp).level,
    weeklyXp: entries.filter((e) => e.weekKey === weekKey).reduce((sum, e) => sum + e.xp, 0),
    weekKey,
    activeDays: state.activeDays,
    streakDays: state.streakDays,
    bestStreak: state.bestStreak,
    milestoneDays: state.milestoneDays,
    streakLastSecuredOn: state.streakLastSecuredDate,
    freezes: state.freezes,
    freezeEarnProgress: state.freezeEarnProgress,
    leagueTier: input.leagueTier ?? state.leagueTier,
    badges,
    ledger: entries,
  };
}
