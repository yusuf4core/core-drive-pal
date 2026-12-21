// Scoring versions. A change to how XP is earned never rewrites the past: it starts a new version from a moment in
// time, and only logs recorded from then on are scored by it. Each XP event keeps the version that scored it, and
// events already earned are carried through every later sync as they are (game-replay.ts).
//
// To change a rule or a strength standard: add a version at the end with a `from` just after it deploys, and give the
// versions before it the old values in their own entries. tests/scoring.test.mjs fails until that is done.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { DAILY_EVERYDAY_XP_CAP, STREAK_MILESTONES, XP_RULES, type XpEventType } from "./game.ts";
import { LEVEL_UP_XP } from "./muscle-map.ts";
import { STRENGTH_STANDARDS, type StrengthStandards } from "./strength-standards.ts";

export type ScoringRules = {
  version: number;
  /** Logs recorded from this moment (epoch ms) use these rules, until the next version begins. */
  from: number;
  xp: typeof XP_RULES;
  dailyCap: number;
  milestones: typeof STREAK_MILESTONES;
  levelUpXp: typeof LEVEL_UP_XP;
  standards: StrengthStandards;
  /** XP that never counts towards a league, though it counts for the member's own level. */
  notInLeague: readonly XpEventType[];
  /** Which daily targets the 4 Cores, protein and water XP are scored against: the first formula, or the plan
   * engine's (plan-nutrition.ts). */
  targets: "v1" | "engine" | "lean";
};

const today = { xp: XP_RULES, dailyCap: DAILY_EVERYDAY_XP_CAP, milestones: STREAK_MILESTONES, levelUpXp: LEVEL_UP_XP, standards: STRENGTH_STANDARDS };

/** Before version 5, a challenge win was listed at 50 XP, though nothing could earn it. */
const oldWin = <T extends typeof XP_RULES>(xp: T): T => ({ ...xp, challenge_win: { ...xp.challenge_win, xp: 50 } });

/** Before version 6, training together was listed at up to 2 a day, though nothing could earn it. */
const oldTogether = <T extends typeof XP_RULES>(xp: T): T => ({ ...xp, train_together: { ...xp.train_together, limit: 2 } });

/** Before version 3, closing a core earned nothing. */
const noCores = { ...oldTogether(oldWin(XP_RULES)), core_closed: { ...XP_RULES.core_closed, xp: 0 }, perfect_day: { ...XP_RULES.perfect_day, xp: 0 } };

// Finishing a challenge, winning a 1v1, winning Group leader and training together earn XP for the member's level, but
// never count in the league, which counts consistency and personal bests. Nothing could earn any of them before Squad
// part 2 (a 1v1 win before version 5, training together before version 6), so every version can say so without
// changing anything already earned.
const SOCIAL: readonly XpEventType[] = ["challenge_finish", "challenge_win", "group_leader", "train_together"];


export const SCORING_VERSIONS: readonly ScoringRules[] = [
  { version: 1, from: 0, ...today, xp: noCores, notInLeague: [...SOCIAL], targets: "v1" },
  // Leagues count consistency and personal bests, never how much is lifted. Muscle levels compare a lift with
  // strength standards, so their XP stays out of the league from here.
  { version: 2, from: Date.UTC(2026, 11, 12), ...today, xp: noCores, notInLeague: ["muscle_level_up", ...SOCIAL], targets: "v1" },
  // Closing a core earns XP, and all 4 in a day earn a bonus.
  { version: 3, from: Date.UTC(2026, 11, 13), ...today, xp: oldTogether(oldWin(XP_RULES)), notInLeague: ["muscle_level_up", ...SOCIAL], targets: "v1" },
  // Daily targets from the plan engine: Recover better at maintenance, fat 20 to 35%, carbs by training load.
  { version: 4, from: Date.UTC(2026, 11, 16), ...today, xp: oldTogether(oldWin(XP_RULES)), notInLeague: ["muscle_level_up", ...SOCIAL], targets: "engine" },
  // 1v1 challenges: the winner earns 30 XP on top of the 20 for finishing, so a win is worth one workout (50).
  { version: 5, from: Date.UTC(2026, 11, 17), ...today, xp: oldTogether(XP_RULES), notInLeague: ["muscle_level_up", ...SOCIAL], targets: "engine" },
  // Training together: 20 XP once a day for finishing 20 minutes or more in a session, like finishing a challenge.
  { version: 6, from: Date.UTC(2026, 11, 18), ...today, notInLeague: ["muscle_level_up", ...SOCIAL], targets: "engine" },
  // Body metrics: with a measured body fat % (adults), energy and protein targets use lean mass (plan-nutrition.ts).
  // Set `from` to just after the merge deploys, if that is later.
  { version: 7, from: Date.UTC(2026, 11, 28), ...today, notInLeague: ["muscle_level_up", ...SOCIAL], targets: "lean" },
];

/** The rules for a log recorded at this moment. */
export function scoringRulesAt(at: number, versions: readonly ScoringRules[] = SCORING_VERSIONS): ScoringRules {
  let out = versions[0]!;
  for (const v of versions) if (at >= v.from) out = v;
  return out;
}

export const currentScoring = (versions: readonly ScoringRules[] = SCORING_VERSIONS): ScoringRules => versions[versions.length - 1]!;

/** Whether an XP event counts towards the league, by the rules that scored it. */
export function countsInLeague(event: { type: XpEventType; scoringVersion: number }, versions: readonly ScoringRules[] = SCORING_VERSIONS): boolean {
  const rules = versions.find((v) => v.version === event.scoringVersion) ?? currentScoring(versions);
  return !rules.notInLeague.includes(event.type);
}
