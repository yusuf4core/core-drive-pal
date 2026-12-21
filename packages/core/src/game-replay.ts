// Rebuilds a member's game state from what they logged. The server runs this (supabase/functions/game-sync) so
// XP, level, streak, freezes, badges and weekly XP never come from the client.
//
// The replay walks every log in the order it was recorded and applies the same rules as the app store:
// awardXp for XP and its limits, secureStreakDay for streaks, freezes and milestones, reconcileStreak for missed
// days. Each step runs at the time the row was recorded, so a log backdated by more than 24 hours earns nothing,
// exactly as it would in the app.
//
// What is already earned stays earned. XP events saved by an earlier sync come in as `settled` and go out as they
// were, whatever the rules say now; only logs with no event yet are scored, by the rules of the day they were recorded
// (scoring.ts). A settled event goes only when the member deletes the log behind it. Badges are never taken back.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { t as tx, translatedLabels } from "./i18n.ts";
import { oneOnOneAwards, type OneOnOneOutcome } from "./one-on-one.ts";
import { togetherAwards, type TogetherWorkout } from "./together.ts";
import { earnsXp } from "./activity-sources.ts";
import {
  awardXp,
  freshUserGameState,
  isoWeekKey,
  levelFromXp,
  STREAK_MILESTONES,
  reconcileStreak,
  secureStreakDay,
  type GameState,
  type LeagueTier,
  type XpEvent,
  type XpLedgerEntry,
} from "./game.ts";
import { computeTargets, FRESH_PROFILE, type DailyTargets, type UserProfile } from "./goals.ts";
import { profileDayTargets } from "./plan-nutrition.ts";
import { buildCores, CAN_FLUID_ML, type CoreId } from "./cores.ts";
import { READINESS_PER_QUALITY, READINESS_UNRATED } from "./fuel.ts";
import { isTrainingDay as isPlanDay } from "./next-up.ts";
import type { Programme } from "./programmes.ts";
import { isBodyResponse } from "./body-response.ts";
import { dayStart, DEFAULT_TIME_ZONE, streakDay, ukDate, ukWeekStart, wallClock, zoneAt, zoneChanges, zonesOver, type ZoneChange } from "./time-zones.ts";
import { workingSetsDone, workoutCredit } from "./workout-credit.ts";
import { activityById, extraActivityKcal } from "./activities.ts";
import { daysBetween, earnedLevels, LEVEL_BADGES, LEVEL_INDEX, muscleMap, STRENGTH_WINDOW_DAYS, type KnownLift, type MapSet, type RegionResult } from "./muscle-map.ts";
import { LEVEL_LABELS, STANDARD_LIFTS } from "./strength-standards.ts";
import { countsInLeague, currentScoring, scoringRulesAt, SCORING_VERSIONS, type ScoringRules } from "./scoring.ts";

/**
 * The day's targets by the scoring version in force: versions before 4 keep the first formula. From version 4 the
 * energy of extra activities logged that day (Log activity, capped) is added to calories, as carbohydrate.
 */
export function targetsBy(rules: Pick<ScoringRules, "targets">, profile: UserProfile, age: number, trainingDay: boolean, activityKcal = 0): DailyTargets {
  if (rules.targets === "v1") return computeTargets(profile, age, trainingDay);
  // Lean mass from a measured body fat % only from version 7.
  const t = profileDayTargets(rules.targets === "lean" ? profile : { ...profile, bodyFatPct: null }, age, trainingDay);
  const extra = Math.max(0, Math.round(activityKcal));
  return extra > 0 ? { ...t, kcal: t.kcal + extra, carbs: t.carbs + Math.round(extra / 4) } : t;
}
import { isMuscleRegion, MUSCLE_REGIONS, REGION_LABELS, type MuscleRegion, type MuscleWeight } from "./muscle-regions.ts";

/** One food log. protein is the entry total (already multiplied by qty). */
export type ReplayFood = {
  id: string;
  date: string;
  meal: string;
  kind: "food" | "4core" | "drink" | string;
  protein: number;
  qty: number;
  recordedAt: number;
  /** The entry's calories, for closing Energy. Missing: none. */
  kcal?: number | undefined;
};

/** A night's sleep, dated the day the member woke. quality is 1 to 5. */
export type ReplaySleep = { date: string; hours: number; quality: number | null; recordedAt: number };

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
  /** A GPS session short of its plan session: the share done. That share of XP, and it never closes Performance. */
  targetShare?: number | null;
  /** Which plan day it was, to know whether a day was a training day. */
  programmeId?: string | undefined;
  dayId?: string | undefined;
  /** The workout's sets, for muscle levels. Missing: the workout counts for nothing on the muscle map. */
  sets?: Array<Omit<MapSet, "date">> | undefined;
  /** Net energy of a Log activity entry (its manual cardio summary). Missing: none. */
  activityKcal?: number | null | undefined;
};

/** An XP award and the scoring version that made it. */
export type ScoredEntry = XpLedgerEntry & { scoringVersion: number };

export type ReplayInput = {
  profile: UserProfile;
  age: number;
  under16?: boolean;
  foods: ReplayFood[];
  water: ReplayWater[];
  workouts: ReplayWorkout[];
  sleep?: ReplaySleep[] | undefined;
  /** The member's active plan, for which days are training days. */
  plan?: Pick<Programme, "id" | "days"> | null | undefined;
  /** The time zones the member has been in, oldest first. Missing: this device's. */
  zones?: readonly ZoneChange[] | undefined;
  /** The time of the sync. Missed days up to this moment are applied. */
  nowMs: number;
  /** League tier is decided by the weekly league job, not the replay. It is carried through unchanged. */
  leagueTier?: LeagueTier;
  /** Muscle weights for custom exercises (exercise_muscles), and best lifts the member typed in. */
  muscleWeights?: Record<string, MuscleWeight[]> | undefined;
  knownLifts?: KnownLift[] | undefined;
  /** XP events, badges and the level already earned, as saved by the last sync. They are kept. */
  settled?: ScoredEntry[] | undefined;
  heldBadges?: readonly string[] | undefined;
  heldLevel?: number | undefined;
  /** Scoring versions, oldest first. Only tests pass their own. */
  versions?: readonly ScoringRules[] | undefined;
  /**
   * XP that comes from Squad: a challenge finished, or a 48-hour window won as Group leader. Each is scored by the rules
   * of the moment it happened, like any log, and stays once earned.
   */
  awards?: SocialAward[] | undefined;
};

/** An XP award from Squad, by the row behind it (challenge_members, one_on_ones or group_leader_awards). */
export type SocialAward = { id: string; type: "challenge_finish" | "challenge_win" | "group_leader" | "train_together"; label: string; date: string; at: number };

/** What each day held, for challenges: the cores closed and the workouts finished. */
export type ReplayDay = { cores: CoreId[]; workouts: number };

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
  ledger: ScoredEntry[];
  /** Each region's level today, for muscle_levels. */
  muscleLevels: MuscleLevelRow[];
  /** Each date's closed cores and finished workouts, for challenge progress. */
  days: Record<string, ReplayDay>;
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
  "group-leader",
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
  | { kind: "workout"; at: number; order: 2; item: ReplayWorkout }
  | { kind: "sleep"; at: number; order: 3; item: ReplaySleep & { id: string } }
  | { kind: "award"; at: number; order: 4; item: SocialAward };

/** What the 4 Cores for a day are worked out from. */
const CORE_NAMES: Record<CoreId, string> = translatedLabels(["energy", "performance", "hydration", "recovery"], "game:game.cores");

export function replayGame(input: ReplayInput): GameSnapshot {
  const steps: Step[] = [
    ...input.foods.map((item): Step => ({ kind: "food", at: item.recordedAt, order: 0, item })),
    ...input.water.map((item): Step => ({ kind: "water", at: item.recordedAt, order: 1, item })),
    ...input.workouts.map((item): Step => ({ kind: "workout", at: item.recordedAt, order: 2, item })),
    ...(input.awards ?? []).map((item): Step => ({ kind: "award", at: item.at, order: 4, item })),
    ...(input.sleep ?? []).map((item): Step => ({ kind: "sleep", at: item.recordedAt, order: 3, item: { ...item, id: item.date } })),
  ]
    .filter((s) => s.at <= input.nowMs)
    .sort((a, b) => a.at - b.at || a.order - b.order || (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0));

  const under16 = Boolean(input.under16);
  let state: GameState = freshUserGameState(steps[0]?.at ?? input.nowMs);
  const versions = input.versions ?? SCORING_VERSIONS;
  const ledger = new Map<string, ScoredEntry>();
  // The ledger by day, with streak milestones apart: what an award checks its limits and repeats against.
  const byDay = new Map<string, ScoredEntry[]>();
  const milestones: ScoredEntry[] = [];
  const keep = (e: ScoredEntry) => {
    if (ledger.has(e.id)) return;
    ledger.set(e.id, e);
    byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
    if (e.type === "streak_milestone") milestones.push(e);
  };
  const source = settledSources(input);
  let droppedXp = 0;
  for (const e of input.settled ?? []) {
    if (source(e)) keep(e);
    else droppedXp += e.xp;
  }
  const foodsSoFar: ReplayFood[] = [];
  const waterSoFar: ReplayWater[] = [];
  const workoutsSoFar: ReplayWorkout[] = [];
  const sleepSoFar = new Map<string, ReplaySleep>();
  const zones = input.zones ?? [];
  const proteinDays = new Set<string>();
  const waterDays = new Set<string>();
  // Muscle levels: every set so far, and the best level each region has reached from logged sets.
  const setsSoFar: MapSet[] = [];
  const bestLevel = new Map<MuscleRegion, number>();
  let trainingSince: string | null = null;
  const mapBase = { sex: input.profile.sex, age: input.age, bodyweightKg: input.profile.weightKg, weights: input.muscleWeights };

  const given = (date: string) => {
    state = { ...state, xpLedger: [...(byDay.get(date) ?? []), ...milestones] };
  };
  const collect = (version: number) => {
    for (const e of state.xpLedger) keep({ ...e, scoringVersion: version });
  };
  /** Whether the member has this award, from now or from before. */
  const award = (event: XpEvent & { date: string }, at: number): boolean => {
    if (ledger.has(event.id)) return true;
    const rules = scoringRulesAt(at, versions);
    given(event.date);
    state = awardXp(state, event, at, rules).state;
    collect(rules.version);
    return ledger.has(event.id);
  };
  /**
   * The app secures the day the member logs on. A backfill for an earlier day does not secure today. Until 3am a log
   * still counts for the day before, whichever of the two it is dated, or for the new day once that one is safe.
   * Just after a journey the phone's date may be the old zone's, so a day from either counts.
   */
  const secure = (date: string, at: number) => {
    const near = zonesOver(at, zones);
    const here: Array<string | undefined> = near.length ? near : [undefined];
    const zone = here.find((z) => date === streakDay(at, z) || date === wallClock(at, z).date);
    if (zone === undefined && !(here.length === 1 && here[0] === undefined && (date === streakDay(at) || date === wallClock(at).date))) return;
    const late = streakDay(at, zone);
    const safe = state.streakLastSecuredDate !== null && state.streakLastSecuredDate >= late;
    const day = late < date && !safe ? late : date;
    const rules = scoringRulesAt(at, versions);
    given(day);
    state = secureStreakDay(state, { under16, nowMs: at, rules, date: day }).state;
    collect(rules.version);
  };
  /** Missed days up to a moment. For a day after a change of zone, a day is missed only once it is over in both. */
  const settleDays = (at: number) => {
    const near = zonesOver(at, zones);
    const today = near.map((z) => streakDay(at, z)).sort()[0];
    state = reconcileStreak({ ...state, timeZone: zoneAt(at, zones) }, at, today);
  };
  // The cores closed on each day, whatever XP they earned, for challenges.
  const closedOn = new Map<string, Set<CoreId>>();
  /** The 4 Cores for a day, by the app's own rules: each one closed for the first time that day earns XP. */
  const closeCores = (date: string, at: number) => {
    const rules = scoringRulesAt(at, versions);
    const [y = 2000, m = 1, d = 1] = date.split("-").map(Number);
    const training = input.plan ? isPlanDay(input.plan, new Date(y, m - 1, d, 12), workoutsSoFar.filter((w) => w.programmeId && w.dayId).map((w) => ({ id: w.id, programmeId: w.programmeId!, dayId: w.dayId!, date: w.date }))) : false;
    const t = targetsBy(rules, input.profile, input.age, training, extraActivityKcal(workoutsSoFar.filter((w) => w.date === date), input.profile.goal));
    const eaten = foodsSoFar.filter((f) => f.date === date);
    const night = sleepSoFar.get(date);
    const cores = buildCores({
      kcal: eaten.reduce((n, f) => n + (f.kcal ?? 0), 0),
      kcalTarget: t.kcal,
      protein: eaten.reduce((n, f) => n + f.protein, 0),
      proteinTarget: t.protein,
      waterMl: waterSoFar.filter((w) => w.date === date).reduce((n, w) => n + w.ml, 0),
      waterTargetMl: t.waterMl,
      canCount: eaten.filter((f) => f.kind === "4core").reduce((n, f) => n + f.qty, 0),
      trainingDay: training,
      workoutLoggedToday: workoutsSoFar.some((w) => w.date === date && (w.workingSets === null || w.workingSets === undefined || workoutCredit(w.plannedSets, w.workingSets, w.targetShare).closes)),
      restDayLogged: false,
      sessionTime: null,
      sleepHours: night?.hours ?? 0,
      readinessScore: night?.quality ? night.quality * READINESS_PER_QUALITY : READINESS_UNRATED,
    });
    const closed = closedOn.get(date) ?? new Set<CoreId>();
    for (const core of cores) if (core.closed) closed.add(core.id);
    closedOn.set(date, closed);
    if (rules.xp.core_closed.xp <= 0) return;
    for (const core of cores) if (core.closed) award({ id: `core-${core.id}-${date}`, type: "core_closed", label: tx("common:gameReplay.closed", { value: CORE_NAMES[core.id] }), date }, at);
    if (cores.every((core) => core.closed)) award({ id: `cores-all-${date}`, type: "perfect_day", label: tx("common:gameReplay.all4CoresClosed"), date }, at);
  };
  const isTrainingDay = (date: string) => workoutsSoFar.some((w) => w.date === date);

  for (const step of steps) {
    settleDays(step.at);

    if (step.kind === "award") {
      const a = step.item;
      award({ id: a.id, type: a.type, label: a.label, date: a.date }, step.at);
    } else if (step.kind === "sleep") {
      sleepSoFar.set(step.item.date, step.item);
      closeCores(step.item.date, step.at);
    } else if (step.kind === "food") {
      const f = step.item;
      foodsSoFar.push(f);
      // Cans never earn XP, but count towards protein and fluid.
      if (f.kind === "4core") {
        closeCores(f.date, step.at);
        continue;
      }
      award({ id: `meal-${f.id}`, type: "meal_logged", label: tx("common:gameReplay.mealLogged"), date: f.date }, step.at);
      const today = foodsSoFar.filter((l) => l.date === f.date);
      const protein = today.reduce((sum, l) => sum + l.protein, 0);
      const targets = targetsBy(scoringRulesAt(step.at, versions), input.profile, input.age, isTrainingDay(f.date));
      if (protein >= targets.protein && award({ id: `protein-${f.date}`, type: "protein_target_hit", label: tx("common:gameReplay.proteinTargetHit"), date: f.date }, step.at)) {
        proteinDays.add(f.date);
      }
      const mealSlots = new Set(today.filter((l) => l.kind === "food").map((l) => l.meal));
      if (mealSlots.size >= 3) award({ id: `foodlog-${f.date}`, type: "food_log_complete", label: tx("common:gameReplay.fullDayLogged"), date: f.date }, step.at);
      closeCores(f.date, step.at);
      secure(f.date, step.at);
    } else if (step.kind === "water") {
      const w = step.item;
      waterSoFar.push(w);
      const water = waterSoFar.filter((x) => x.date === w.date).reduce((sum, x) => sum + x.ml, 0);
      const canFluid = foodsSoFar.filter((l) => l.date === w.date && l.kind === "4core").reduce((sum, l) => sum + l.qty * CAN_FLUID_ML, 0);
      const targets = targetsBy(scoringRulesAt(step.at, versions), input.profile, input.age, isTrainingDay(w.date));
      if (water + canFluid >= targets.waterMl) {
        if (award({ id: `water-${w.date}`, type: "water_target_hit", label: tx("common:gameReplay.waterTargetHit"), date: w.date }, step.at)) waterDays.add(w.date);
        secure(w.date, step.at);
      }
      closeCores(w.date, step.at);
    } else {
      const wk = step.item;
      workoutsSoFar.push(wk);
      const credit = wk.workingSets === null || wk.workingSets === undefined ? null : workoutCredit(wk.plannedSets, wk.workingSets, wk.targetShare);
      award({ id: `workout-${wk.id}`, type: "workout_finished", label: tx("common:gameReplay.workoutFinished"), date: wk.date, workoutId: wk.id, ...(credit ? { amount: credit.xp } : {}) }, step.at);
      for (let i = 0; i < Math.min(3, wk.prs); i += 1) {
        award({ id: `pr-${wk.id}-${i}`, type: "new_pr", workoutId: wk.id, label: tx("common:gameReplay.newPersonalRecord"), date: wk.date }, step.at);
      }
      // A new muscle level from logged sets earns XP once per region and level, and a badge.
      if (wk.sets?.length) {
        for (const s of wk.sets) setsSoFar.push({ ...s, date: wk.date });
        if (!trainingSince && wk.sets.some((s) => s.done && s.setType !== "warmup")) trainingSince = wk.date;
        // Only the last 90 days count for levels, so older sets are dropped as the replay moves on.
        while (setsSoFar.length && daysBetween(setsSoFar[0]!.date, wk.date) >= STRENGTH_WINDOW_DAYS) setsSoFar.shift();
        const rules = scoringRulesAt(step.at, versions);
        const levels = earnedLevels({ ...mapBase, standards: rules.standards, today: wk.date, sets: setsSoFar, trainingSince });
        for (const [region, level] of Object.entries(levels) as Array<[MuscleRegion, keyof typeof LEVEL_INDEX]>) {
          const idx = LEVEL_INDEX[level];
          const before = bestLevel.get(region) ?? 1;
          if (idx <= before) continue;
          bestLevel.set(region, idx);
          for (let i = before + 1; i <= idx; i += 1) {
            const reached = (["intermediate", "advanced", "elite"] as const)[i - 2]!;
            award({ id: `muscle-${region}-${reached}`, type: "muscle_level_up", amount: rules.levelUpXp[reached], workoutId: wk.id, label: `${REGION_LABELS[region]}: ${LEVEL_LABELS[reached]}`, date: wk.date }, step.at);
          }
        }
      }
      closeCores(wk.date, step.at);
      secure(wk.date, step.at);
    }
  }

  settleDays(input.nowMs);

  const earned = activityBadges({
    workouts: workoutsSoFar.length,
    prs: workoutsSoFar.reduce((sum, w) => sum + w.prs, 0),
    volumeKg: workoutsSoFar.reduce((sum, w) => sum + w.volumeKg, 0),
    proteinDays: proteinDays.size,
    waterDays: waterDays.size,
  });
  // A muscle level can fall with the lifts behind it. Its XP and badge are kept.
  const leaderBadge = [...ledger.values()].some((e) => e.type === "group_leader") ? ["group-leader"] : [];
  const muscleBadges = Object.entries(LEVEL_BADGES).filter(([level]) => MUSCLE_REGIONS.some((r) => ledger.has(`muscle-${r}-${level}`))).map(([, badge]) => badge);
  const badges = [...new Set([...state.badges, ...earned, ...muscleBadges, ...leaderBadge, ...(input.heldBadges ?? [])])].filter((b) => (REPLAY_BADGES as readonly string[]).includes(b)).sort();

  const entries = [...ledger.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  // The league week turns over on Monday at midnight in the UK, wherever the member is, so its XP is what was earned since.
  const weekKey = isoWeekKey(ukDate(input.nowMs));
  const weekStart = ukWeekStart(input.nowMs);
  const xp = entries.reduce((sum, e) => sum + e.xp, 0);
  // A level is kept too, less any the member lost by deleting logs.
  const lost = levelFromXp(xp + droppedXp).level - levelFromXp(xp).level;
  return {
    xp,
    level: Math.max(levelFromXp(xp).level, (input.heldLevel ?? 1) - lost),
    weeklyXp: entries.filter((e) => e.at >= weekStart && countsInLeague(e, versions)).reduce((sum, e) => sum + e.xp, 0),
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
    muscleLevels: muscleMap({ ...mapBase, standards: currentScoring(versions).standards, today: wallClock(input.nowMs, zoneAt(input.nowMs, zones)).date, sets: setsSoFar, trainingSince, knownLifts: input.knownLifts }).map((r) => ({
      region: r.region,
      level: r.level,
      score: Math.round(r.score * 100) / 100,
      basis: r.basis,
      status: r.status,
    })),
    days: Object.fromEntries(
      [...new Set([...closedOn.keys(), ...workoutsSoFar.map((w) => w.date)])].sort().map((date) => [
        date,
        { cores: [...(closedOn.get(date) ?? [])].sort(), workouts: workoutsSoFar.filter((w) => w.date === date).length },
      ]),
    ),
  };
}

/**
 * Whether the log behind a settled event is still there. Awards for a day stay while anything that counts towards them
 * is logged that day. Streak milestones, and awards that come from other features, always stay.
 */
function settledSources(input: ReplayInput): (e: ScoredEntry) => boolean {
  const meals = new Set(input.foods.map((f) => f.id));
  const workouts = new Set(input.workouts.map((w) => w.id));
  const foodDays = new Set(input.foods.filter((f) => f.kind !== "4core").map((f) => f.date));
  const waterDays = new Set(input.water.map((w) => w.date));
  const coreDays: Record<CoreId, Set<string>> = {
    energy: new Set(input.foods.map((f) => f.date)),
    hydration: new Set([...waterDays, ...input.foods.filter((f) => f.kind === "4core").map((f) => f.date)]),
    performance: new Set(input.workouts.map((w) => w.date)),
    recovery: new Set((input.sleep ?? []).map((n) => n.date)),
  };
  return (e) => {
    switch (e.type) {
      case "core_closed":
        return coreDays[e.id.split("-")[1] as CoreId]?.has(e.date) ?? false;
      case "perfect_day":
        return Object.values(coreDays).every((days) => days.has(e.date));
      case "meal_logged":
        return meals.has(e.id.slice("meal-".length));
      case "protein_target_hit":
      case "food_log_complete":
        return foodDays.has(e.date);
      case "water_target_hit":
        return waterDays.has(e.date);
      case "workout_finished":
      case "new_pr":
      case "muscle_level_up":
        return e.workoutId !== undefined && workouts.has(e.workoutId);
      default:
        return true;
    }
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
    body_response?: string | null;
    kcal_adjust?: number | null;
    /** The latest body fat %, kept by a trigger from body_measurements (adults only). */
    body_fat_pct?: number | string | null;
    /** IANA zone now, and every zone so far with when it began. */
    time_zone?: string | null;
    time_zones?: unknown;
  } | null;
  leagueTier?: LeagueTier | null;
  foods: Array<{ id: string; logged_on: string; meal: string; kind: string; protein: number | string; qty: number | string; created_at: string; kcal?: number | string | null }>;
  /** updated_at: when this night was last said to be what it is. */
  sleep?: Array<{ slept_on: string; duration_min: number; quality: number | null; updated_at: string }> | null;
  /** Challenges the member finished (challenge_members rows with finished_at), and Group leader windows won. */
  challengeFinishes?: Array<{ id: string; finished_at: string; title?: string | null }> | null;
  /** Settled 1v1s the member was in: their own score and how it ended for them (one-on-one.ts). */
  oneOnOneResults?: Array<{ id: string; settled_at: string; outcome: OneOnOneOutcome; score: number }> | null;
  leaderAwards?: Array<{ id: string; window_end: string; group_name?: string | null }> | null;
  /** Workouts the member linked to a training-together session, with the minutes they count for (together.ts). */
  togetherWorkouts?: TogetherWorkout[] | null;
  /** The active plan's days, as plan_sessions rows. */
  plan?: { programme_id: string; plan_sessions: Array<{ day_id: string; day_label: string; plan_exercises: Array<{ exercise_id: string; is_lower: boolean }> }> } | null;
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
    target_share?: number | string | null;
    programme_id?: string | null;
    day_id?: string | null;
    /** Set for an imported workout: the app it came from. A Strava workout earns no XP (earnsXp). */
    imported_from?: string | null;
    /** The workout's sets, when read with it. Working sets done are counted from these. */
    workout_sets?: Array<{ done: boolean; set_type: string; exercise_id?: string; exercise_name?: string; weight_kg?: number | string; reps?: number }> | null;
    /** Its cardio summary, when read with it. A manual one from Log activity carries the activity's energy. */
    cardio_sessions?: Array<{ source: string; activity: string; calories: number | string }> | null;
  }>;
  /** Muscle weights for custom exercises (exercise_muscles rows with a user). */
  exerciseMuscles?: Array<{ exercise_id: string; region: string; weight: number | string }> | null;
  /** Best lifts typed in at onboarding (known_lifts rows). */
  knownLifts?: Array<{ lift: string; weight_kg: number | string; reps: number; entered_on: string; exercise_id?: string | null }> | null;
  /** What the last sync saved: the XP ledger, badge codes and level. */
  xpEvents?: XpEventRow[] | null;
  badges?: string[] | null;
  level?: number | null;
};

export type XpEventRow = {
  /** The award's id. Null on rows saved before ids were kept. */
  event_key: string | null;
  scoring_version: number;
  type: string;
  xp: number;
  everyday: boolean;
  event_on: string;
  week_key: string;
  month_key: string;
  workout_id: string | null;
  label: string;
  occurred_at: string;
};

/** Saved XP events as settled awards. Rows from before ids were kept get theirs worked out from the log behind them. */
export function settledFromRows(rows: readonly XpEventRow[], foods: ReplayRows["foods"]): ScoredEntry[] {
  const mealsTaken = new Set(rows.map((r) => r.event_key));
  const prs = new Map<string, number>();
  const oldId = (r: XpEventRow, at: number, i: number): string => {
    const wid = r.workout_id ?? "gone";
    switch (r.type) {
      case "meal_logged": {
        // The award's time is the meal's own, give or take rounding.
        const f = foods.find((x) => x.kind !== "4core" && x.logged_on === r.event_on && Math.abs(Date.parse(x.created_at) - at) <= 2 && !mealsTaken.has(`meal-${x.id}`));
        const id = `meal-${f?.id ?? `gone-${i}`}`;
        mealsTaken.add(id);
        return id;
      }
      case "protein_target_hit":
        return `protein-${r.event_on}`;
      case "food_log_complete":
        return `foodlog-${r.event_on}`;
      case "water_target_hit":
        return `water-${r.event_on}`;
      case "workout_finished":
        return `workout-${r.workout_id ?? `gone-${i}`}`;
      case "new_pr": {
        const n = prs.get(wid) ?? 0;
        prs.set(wid, n + 1);
        return `pr-${wid}-${n}`;
      }
      case "muscle_level_up": {
        const region = MUSCLE_REGIONS.find((x) => r.label.startsWith(`${REGION_LABELS[x]}: `));
        const level = (["intermediate", "advanced", "elite"] as const).find((x) => r.label.endsWith(`: ${LEVEL_LABELS[x]}`));
        return region && level ? `muscle-${region}-${level}` : `muscle-old-${i}`;
      }
      case "streak_milestone": {
        const m = STREAK_MILESTONES.find((x) => x.title === r.label);
        return `streak-milestone-${m?.days ?? `old-${i}`}`;
      }
      default:
        return `old-${r.type}-${r.event_on}-${i}`;
    }
  };
  return rows.map((r, i) => {
    const at = Math.round(Date.parse(r.occurred_at));
    return {
      id: r.event_key ?? oldId(r, at, i),
      type: r.type as ScoredEntry["type"],
      xp: r.xp,
      everyday: r.everyday,
      date: r.event_on,
      weekKey: r.week_key,
      monthKey: r.month_key,
      ...(r.workout_id ? { workoutId: r.workout_id } : {}),
      label: r.label,
      at,
      scoringVersion: r.scoring_version,
    };
  });
}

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
    ...(isBodyResponse(p.body_response) ? { bodyResponse: p.body_response } : {}),
    ...(p.kcal_adjust ? { kcalAdjust: p.kcal_adjust } : {}),
    ...(p.body_fat_pct !== null && p.body_fat_pct !== undefined && Number.isFinite(Number(p.body_fat_pct)) ? { bodyFatPct: Number(p.body_fat_pct) } : {}),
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
    zones: zoneChanges(p.time_zone, p.time_zones),
    ...(rows.plan ? { plan: planFromRow(rows.plan) } : {}),
    sleep: (rows.sleep ?? []).map((n) => ({ date: n.slept_on, hours: n.duration_min / 60, quality: n.quality, recordedAt: Date.parse(n.updated_at) })),
    ...(rows.leagueTier ? { leagueTier: rows.leagueTier } : {}),
    foods: rows.foods.map((f) => ({ id: f.id, date: f.logged_on, meal: f.meal, kind: f.kind, protein: Number(f.protein), qty: Number(f.qty), recordedAt: Date.parse(f.created_at), ...(f.kcal === undefined || f.kcal === null ? {} : { kcal: Number(f.kcal) }) })),
    water: rows.water.map((w) => ({ id: w.id, date: w.logged_on, ml: w.amount_ml, recordedAt: Date.parse(w.created_at) })),
    workouts: rows.workouts
      .filter((w) => w.finished_at !== null && earnsXp(w.imported_from))
      .map((w) => ({
        id: w.id,
        date: w.performed_on,
        prs: w.prs?.length ?? 0,
        volumeKg: Number(w.volume_kg),
        recordedAt: Date.parse(w.created_at),
        plannedSets: w.planned_sets ?? null,
        targetShare: w.target_share === null || w.target_share === undefined ? null : Number(w.target_share),
        ...(w.programme_id && w.day_id ? { programmeId: w.programme_id, dayId: w.day_id } : {}),
        workingSets: w.workout_sets ? workingSetsDone([{ sets: w.workout_sets.map((s) => ({ done: s.done, setType: s.set_type })) }]) : null,
        sets: w.workout_sets?.filter((s) => s.exercise_id).map((s) => ({ exerciseId: s.exercise_id!, name: s.exercise_name, weightKg: Number(s.weight_kg ?? 0), reps: s.reps ?? 0, done: s.done, setType: s.set_type })),
        activityKcal: activityKcalOf(w.cardio_sessions),
      })),
    muscleWeights: muscleWeightsFromRows(rows.exerciseMuscles ?? []),
    knownLifts: (rows.knownLifts ?? []).filter((k) => isStandardLift(k.lift)).map((k) => ({ lift: k.lift as KnownLift["lift"], weightKg: Number(k.weight_kg), reps: k.reps, date: k.entered_on, exerciseId: k.exercise_id ?? null })),
    settled: settledFromRows(rows.xpEvents ?? [], rows.foods),
    awards: socialAwardsFromRows(rows),
    heldBadges: rows.badges ?? [],
    ...(rows.level ? { heldLevel: rows.level } : {}),
  };
}

/** Squad's XP awards, by their rows' ids, so each is earned once whatever happens to the row later. */
export function socialAwardsFromRows(rows: Pick<ReplayRows, "challengeFinishes" | "oneOnOneResults" | "leaderAwards" | "togetherWorkouts">): SocialAward[] {
  return [
    // Once a day, keyed by the day, so a second session that day earns nothing more.
    ...togetherAwards(rows.togetherWorkouts ?? []).map((t): SocialAward => {
      // On the member's UK day (the workout's date), when the workout that earned it finished; with no finish time, the
      // start of that UK day. Noon UTC was used before, and a replay drops anything still to come, so a morning
      // session's bonus waited until the afternoon.
      const at = t.at ?? dayStart(t.date, DEFAULT_TIME_ZONE);
      return { id: t.key, type: "train_together", label: tx("common:gameReplay.trainedTogether"), date: t.date, at };
    }),
    ...(rows.oneOnOneResults ?? []).flatMap((r): SocialAward[] => {
      const at = Date.parse(r.settled_at);
      const won = oneOnOneAwards(r.outcome, r.score);
      return [
        ...(won.finish ? [{ id: `one-on-one-${r.id}`, type: "challenge_finish" as const, label: tx("common:gameReplay.n1v1Finished"), date: ukDate(at), at }] : []),
        ...(won.win ? [{ id: `one-on-one-win-${r.id}`, type: "challenge_win" as const, label: tx("common:gameReplay.n1v1Win"), date: ukDate(at), at }] : []),
      ];
    }),
    ...(rows.challengeFinishes ?? []).map((c): SocialAward => {
      const at = Date.parse(c.finished_at);
      return { id: `challenge-${c.id}`, type: "challenge_finish", label: c.title ? tx("common:gameReplay.challengeFinished", { title: c.title }) : tx("common:gameReplay.challengeFinished2"), date: ukDate(at), at };
    }),
    ...(rows.leaderAwards ?? []).map((l): SocialAward => {
      const at = Date.parse(l.window_end);
      return { id: `leader-${l.id}`, type: "group_leader", label: l.group_name ? tx("common:gameReplay.groupLeader", { group_name: l.group_name }) : tx("common:gameReplay.groupLeader2"), date: ukDate(at), at };
    }),
  ];
}

/** A plan row with just what the week schedule needs. */
function planFromRow(plan: NonNullable<ReplayRows["plan"]>): Pick<Programme, "id" | "days"> {
  return {
    id: plan.programme_id,
    days: plan.plan_sessions.map((s) => ({
      id: s.day_id, dayLabel: s.day_label, title: "", estMinutes: 0, load: "moderate" as const,
      exercises: s.plan_exercises.map((e) => ({ id: e.exercise_id, name: "", sets: 0, reps: "", targetRpe: 0, restSec: 0, isLower: e.is_lower, alternatives: [] })),
    })),
  };
}

function isStandardLift(x: string): boolean {
  return (STANDARD_LIFTS as readonly string[]).includes(x);
}

/** exercise_muscles rows as a map from exercise id to its weights. */
/**
 * The energy of a session logged in 4Core: Log activity (a manual summary for a known activity) or a 4Core GPS
 * recording. Sessions from connected apps and watches add none here. Read only from scoring version 4 (targets
 * "engine"), which starts after this rule, so no saved score changes.
 */
function activityKcalOf(cardio: ReadonlyArray<{ source: string; activity: string; calories: number | string }> | null | undefined): number | null {
  const c = cardio?.find((x) => (x.source === "Manual" && activityById(x.activity)) || x.source === "GPS");
  return c ? Math.max(0, Number(c.calories) || 0) : null;
}

export function muscleWeightsFromRows(rows: Array<{ exercise_id: string; region: string; weight: number | string }>): Record<string, MuscleWeight[]> {
  const out: Record<string, MuscleWeight[]> = {};
  for (const r of rows) if (isMuscleRegion(r.region)) (out[r.exercise_id] ??= []).push({ region: r.region, weight: Number(r.weight) });
  return out;
}
