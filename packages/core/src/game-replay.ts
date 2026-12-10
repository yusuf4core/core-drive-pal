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
import { computeTargets, FRESH_PROFILE, type UserProfile } from "./goals.ts";
import { CAN_FLUID_ML } from "./cores.ts";
import { workingSetsDone, workoutCredit } from "./workout-credit.ts";
import { daysBetween, earnedLevels, LEVEL_BADGES, LEVEL_INDEX, LEVEL_UP_XP, muscleMap, STRENGTH_WINDOW_DAYS, type KnownLift, type MapSet, type RegionResult } from "./muscle-map.ts";
import { LEVEL_LABELS, STANDARD_LIFTS } from "./strength-standards.ts";
import { isMuscleRegion, REGION_LABELS, type MuscleRegion, type MuscleWeight } from "./muscle-regions.ts";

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

export type ReplayWorkout = {
  id: string;
  date: string;
  prs: number;
  volumeKg: number;
  recordedAt: number;
  /** Planned working sets, and working sets done. XP scales with the share done. Missing: full credit. */
  plannedSets?: number | null;
  workingSets?: number | null;
  /** The workout's sets, for muscle levels. Missing: the workout counts for nothing on the muscle map. */
  sets?: Array<Omit<MapSet, "date">> | undefined;
};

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
  /** Muscle weights for custom exercises (exercise_muscles), and best lifts the member typed in. */
  muscleWeights?: Record<string, MuscleWeight[]> | undefined;
  knownLifts?: KnownLift[] | undefined;
};

/** A muscle_levels row as game-sync writes it. */
export type MuscleLevelRow = { region: MuscleRegion; level: RegionResult["level"]; score: number; basis: "strength" | "volume"; status: RegionResult["status"] };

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
  /** Each region's level today, for muscle_levels. */
  muscleLevels: MuscleLevelRow[];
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
  "muscle-intermediate",
  "muscle-advanced",
  "muscle-elite",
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
  // Muscle levels: every set so far, and the best level each region has reached from logged sets.
  const setsSoFar: MapSet[] = [];
  const bestLevel = new Map<MuscleRegion, number>();
  const muscleBadges = new Set<string>();
  let trainingSince: string | null = null;
  const mapBase = { sex: input.profile.sex, age: input.age, bodyweightKg: input.profile.weightKg, weights: input.muscleWeights };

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
      const credit = wk.workingSets === null || wk.workingSets === undefined ? null : workoutCredit(wk.plannedSets, wk.workingSets);
      award({ id: `workout-${wk.id}`, type: "workout_finished", label: "Workout finished", date: wk.date, workoutId: wk.id, ...(credit ? { amount: credit.xp } : {}) }, step.at);
      for (let i = 0; i < Math.min(3, wk.prs); i += 1) {
        award({ id: `pr-${wk.id}-${i}`, type: "new_pr", workoutId: wk.id, label: "New personal record", date: wk.date }, step.at);
      }
      // A new muscle level from logged sets earns XP once per region and level, and a badge.
      if (wk.sets?.length) {
        for (const s of wk.sets) setsSoFar.push({ ...s, date: wk.date });
        if (!trainingSince && wk.sets.some((s) => s.done && s.setType !== "warmup")) trainingSince = wk.date;
        // Only the last 90 days count for levels, so older sets are dropped as the replay moves on.
        while (setsSoFar.length && daysBetween(setsSoFar[0]!.date, wk.date) >= STRENGTH_WINDOW_DAYS) setsSoFar.shift();
        const levels = earnedLevels({ ...mapBase, today: wk.date, sets: setsSoFar, trainingSince });
        for (const [region, level] of Object.entries(levels) as Array<[MuscleRegion, keyof typeof LEVEL_INDEX]>) {
          const idx = LEVEL_INDEX[level];
          const before = bestLevel.get(region) ?? 1;
          if (idx <= before) continue;
          bestLevel.set(region, idx);
          for (let i = before + 1; i <= idx; i += 1) {
            const reached = (["intermediate", "advanced", "elite"] as const)[i - 2]!;
            const xp = award({ id: `muscle-${region}-${reached}`, type: "muscle_level_up", amount: LEVEL_UP_XP[reached], workoutId: wk.id, label: `${REGION_LABELS[region]}: ${LEVEL_LABELS[reached]}`, date: wk.date }, step.at);
            if (xp > 0) muscleBadges.add(LEVEL_BADGES[reached]);
          }
        }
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
  const badges = [...new Set([...state.badges, ...earned, ...muscleBadges])].filter((b) => (REPLAY_BADGES as readonly string[]).includes(b)).sort();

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
    muscleLevels: muscleMap({ ...mapBase, today: dateKeyFrom(input.nowMs, 0), sets: setsSoFar, trainingSince, knownLifts: input.knownLifts }).map((r) => ({
      region: r.region,
      level: r.level,
      score: Math.round(r.score * 100) / 100,
      basis: r.basis,
      status: r.status,
    })),
  };
}

/** Database rows as the server reads them (column names as in supabase/migrations). */
export type ReplayRows = {
  profile: {
    sex?: string | null;
    height_cm?: number | string | null;
    weight_kg?: number | string | null;
    activity?: string | null;
    diet?: string | null;
    goal?: string | null;
    training_days?: number | null;
    date_of_birth?: string | null;
  } | null;
  leagueTier?: LeagueTier | null;
  foods: Array<{ id: string; logged_on: string; meal: string; kind: string; protein: number | string; qty: number | string; created_at: string }>;
  water: Array<{ id: string; logged_on: string; amount_ml: number; created_at: string }>;
  /** finished_at is null while a workout is live. Live workouts count for nothing until they are finished. */
  workouts: Array<{
    id: string;
    performed_on: string;
    prs: string[] | null;
    volume_kg: number | string;
    created_at: string;
    finished_at?: string | null;
    planned_sets?: number | null;
    /** The workout's sets, when read with it. Working sets done are counted from these. */
    workout_sets?: Array<{ done: boolean; set_type: string; exercise_id?: string; exercise_name?: string; weight_kg?: number | string; reps?: number }> | null;
  }>;
  /** Muscle weights for custom exercises (exercise_muscles rows with a user). */
  exerciseMuscles?: Array<{ exercise_id: string; region: string; weight: number | string }> | null;
  /** Best lifts typed in at onboarding (known_lifts rows). */
  knownLifts?: Array<{ lift: string; weight_kg: number | string; reps: number; entered_on: string }> | null;
};

/** Whole years between a YYYY-MM-DD birth date and nowMs. */
export function ageOn(dateOfBirth: string | null | undefined, nowMs: number): number {
  if (!dateOfBirth) return 0;
  const [y = 0, m = 1, d = 1] = dateOfBirth.split("-").map(Number);
  const now = new Date(nowMs);
  const age = now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d) ? 1 : 0);
  return Math.max(0, age);
}

/** The core profile for a profiles row, with fresh-profile defaults for anything missing. */
export function userProfileFromRow(row: ReplayRows["profile"]): UserProfile {
  const p = row ?? {};
  return {
    sex: (p.sex ?? FRESH_PROFILE.sex) as UserProfile["sex"],
    heightCm: Number(p.height_cm ?? FRESH_PROFILE.heightCm),
    weightKg: Number(p.weight_kg ?? FRESH_PROFILE.weightKg),
    activity: (p.activity ?? FRESH_PROFILE.activity) as UserProfile["activity"],
    trainingDays: p.training_days ?? FRESH_PROFILE.trainingDays,
    diet: (p.diet ?? FRESH_PROFILE.diet) as UserProfile["diet"],
    goal: (p.goal ?? FRESH_PROFILE.goal) as UserProfile["goal"],
  };
}

/** The replay input for a member's rows. game-sync and its tests both use this, so they cannot drift apart. */
export function replayInputFromRows(rows: ReplayRows, nowMs: number): ReplayInput {
  const p = rows.profile ?? {};
  const profile = userProfileFromRow(rows.profile);
  const age = ageOn(p.date_of_birth, nowMs);
  return {
    profile,
    age,
    under16: age > 0 && age < 16,
    nowMs,
    ...(rows.leagueTier ? { leagueTier: rows.leagueTier } : {}),
    foods: rows.foods.map((f) => ({ id: f.id, date: f.logged_on, meal: f.meal, kind: f.kind, protein: Number(f.protein), qty: Number(f.qty), recordedAt: Date.parse(f.created_at) })),
    water: rows.water.map((w) => ({ id: w.id, date: w.logged_on, ml: w.amount_ml, recordedAt: Date.parse(w.created_at) })),
    workouts: rows.workouts
      .filter((w) => w.finished_at !== null)
      .map((w) => ({
        id: w.id,
        date: w.performed_on,
        prs: w.prs?.length ?? 0,
        volumeKg: Number(w.volume_kg),
        recordedAt: Date.parse(w.created_at),
        plannedSets: w.planned_sets ?? null,
        workingSets: w.workout_sets ? workingSetsDone([{ sets: w.workout_sets.map((s) => ({ done: s.done, setType: s.set_type })) }]) : null,
        sets: w.workout_sets?.filter((s) => s.exercise_id).map((s) => ({ exerciseId: s.exercise_id!, name: s.exercise_name, weightKg: Number(s.weight_kg ?? 0), reps: s.reps ?? 0, done: s.done, setType: s.set_type })),
      })),
    muscleWeights: muscleWeightsFromRows(rows.exerciseMuscles ?? []),
    knownLifts: (rows.knownLifts ?? []).filter((k) => isStandardLift(k.lift)).map((k) => ({ lift: k.lift as KnownLift["lift"], weightKg: Number(k.weight_kg), reps: k.reps, date: k.entered_on })),
  };
}

function isStandardLift(x: string): boolean {
  return (STANDARD_LIFTS as readonly string[]).includes(x);
}

/** exercise_muscles rows as a map from exercise id to its weights. */
export function muscleWeightsFromRows(rows: Array<{ exercise_id: string; region: string; weight: number | string }>): Record<string, MuscleWeight[]> {
  const out: Record<string, MuscleWeight[]> = {};
  for (const r of rows) if (isMuscleRegion(r.region)) (out[r.exercise_id] ??= []).push({ region: r.region, weight: Number(r.weight) });
  return out;
}
