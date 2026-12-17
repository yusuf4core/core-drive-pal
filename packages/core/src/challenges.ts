// Weekly challenges for a group or a few friends: a short list, each counted from the member's own logs. Pure.
// game-sync works out each member's progress with challengeProgress, from the days the replay closed cores and logged
// workouts, and a challenge finished earns a small XP award (challenge_finish in game.ts) through the replay, under
// the scoring rules of the moment it was finished. Only the count is shared: never food, body or health data.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { t } from "./i18n.ts";
import type { CoreId } from "./cores.ts";

export type ChallengeId = "hydration-5" | "energy-5" | "recovery-5" | "workouts-3" | "perfect-2" | "cores-20" | "steps-10k";
export type ChallengeMetric = { kind: "core-days"; core: CoreId } | { kind: "workouts" } | { kind: "perfect-days" } | { kind: "cores" } | { kind: "steps" };

export type Challenge = {
  id: ChallengeId;
  title: string;
  /** One line on what counts. */
  how: string;
  target: number;
  unit: string;
  metric: ChallengeMetric;
  /** Off until the app reads health data. */
  needsHealth?: boolean;
};

export const CHALLENGE_DAYS = 7;
/** Friends a member can ask into one challenge. */
export const CHALLENGE_FRIENDS_MAX = 5;
/** Challenges a member can start in a week. */
export const CHALLENGES_A_WEEK = 3;

export const CHALLENGES: readonly Challenge[] = [
  { id: "hydration-5", get title() { return t("squad:challenges.closeHydration5Days"); }, get how() { return t("squad:challenges.hitYourWaterTargetOn"); }, target: 5, unit: "days", metric: { kind: "core-days", core: "hydration" } },
  { id: "workouts-3", get title() { return t("squad:challenges.n3Workouts"); }, get how() { return t("squad:challenges.finish3WorkoutsInThe"); }, target: 3, unit: "workouts", metric: { kind: "workouts" } },
  { id: "energy-5", get title() { return t("squad:challenges.closeEnergy5Days"); }, get how() { return t("squad:challenges.hitYourFoodTargetOn"); }, target: 5, unit: "days", metric: { kind: "core-days", core: "energy" } },
  { id: "recovery-5", get title() { return t("squad:challenges.closeRecovery5Days"); }, get how() { return t("squad:challenges.logGoodSleepOn5"); }, target: 5, unit: "days", metric: { kind: "core-days", core: "recovery" } },
  { id: "perfect-2", get title() { return t("squad:challenges.n2PerfectDays"); }, get how() { return t("squad:challenges.closeAll4CoresOn"); }, target: 2, unit: "days", metric: { kind: "perfect-days" } },
  { id: "cores-20", get title() { return t("squad:challenges.close20Cores"); }, get how() { return t("squad:challenges.everyCoreYouCloseCounts"); }, target: 20, unit: "cores", metric: { kind: "cores" } },
  { id: "steps-10k", get title() { return t("squad:challenges.n10000StepsADay"); }, get how() { return t("squad:challenges.comesWithAppleHealthAnd"); }, target: 7, unit: "days", metric: { kind: "steps" }, needsHealth: true },
];

export const challengeById = (id: string): Challenge | null => CHALLENGES.find((c) => c.id === id) ?? null;
/** The ones a member can start today. */
export const availableChallenges = (healthConnected = false) => CHALLENGES.filter((c) => !c.needsHealth || healthConnected);

/** What the replay knows about each day: the cores closed and the workouts finished. */
export type ChallengeDay = { cores: readonly CoreId[]; workouts: number };

const addDays = (date: string, n: number) => {
  const [y = 2000, m = 1, d = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
/** The 7 dates a challenge counts, from its first day. */
export const challengeDates = (startsOn: string) => Array.from({ length: CHALLENGE_DAYS }, (_, i) => addDays(startsOn, i));
export const challengeEndsOn = (startsOn: string) => addDays(startsOn, CHALLENGE_DAYS - 1);

/** Progress so far, capped at the target. */
export function challengeProgress(challenge: Challenge, startsOn: string, days: Readonly<Record<string, ChallengeDay>>): number {
  const counted = challengeDates(startsOn).map((d) => days[d] ?? { cores: [], workouts: 0 });
  const m = challenge.metric;
  const n =
    m.kind === "core-days" ? counted.filter((d) => d.cores.includes(m.core)).length
    : m.kind === "workouts" ? counted.reduce((sum, d) => sum + d.workouts, 0)
    : m.kind === "perfect-days" ? counted.filter((d) => d.cores.length >= 4).length
    : m.kind === "cores" ? counted.reduce((sum, d) => sum + Math.min(4, d.cores.length), 0)
    : 0;
  return Math.min(challenge.target, n);
}

/** "3 of 5 days", for the progress bar's label. */
export const progressLabel = (challenge: Challenge, progress: number) => t("squad:challenges.of", { progress, target: challenge.target, value: challenge.target === 1 ? challenge.unit.replace(/s$/, "") : challenge.unit });

export type ChallengeStatus = "upcoming" | "live" | "ended";
/** Where a challenge is on a given UK date. */
export function challengeStatus(startsOn: string, today: string): ChallengeStatus {
  if (today < startsOn) return "upcoming";
  return today > challengeEndsOn(startsOn) ? "ended" : "live";
}

/** "Ends today", "1 day left", "4 days left". */
export function challengeTimeLeft(startsOn: string, today: string): string {
  const status = challengeStatus(startsOn, today);
  if (status === "ended") return "Ended";
  if (status === "upcoming") return t("squad:challenges.startsTomorrow");
  const left = challengeDates(startsOn).filter((d) => d > today).length;
  return left === 0 ? t("squad:challenges.endsToday") : t("squad:challenges.dayLeft", { count: left });
}

/** Everyone in a challenge, furthest first. Finished earlier beats finished later. */
export function challengeTable<T extends { firstName: string; progress: number; finishedAt: number | null }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => b.progress - a.progress || (a.finishedAt ?? Infinity) - (b.finishedAt ?? Infinity) || a.firstName.localeCompare(b.firstName));
}
