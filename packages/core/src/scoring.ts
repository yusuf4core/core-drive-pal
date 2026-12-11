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
};

const today = { xp: XP_RULES, dailyCap: DAILY_EVERYDAY_XP_CAP, milestones: STREAK_MILESTONES, levelUpXp: LEVEL_UP_XP, standards: STRENGTH_STANDARDS };

export const SCORING_VERSIONS: readonly ScoringRules[] = [
  { version: 1, from: 0, ...today, notInLeague: [] },
  // Leagues count consistency and personal bests, never how much is lifted. Muscle levels compare a lift with
  // strength standards, so their XP stays out of the league from here.
  { version: 2, from: Date.UTC(2026, 11, 12), ...today, notInLeague: ["muscle_level_up"] },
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
