import { t as tx } from "./i18n.ts";
import { addDays, dayStart, streakDay, wallClock } from "./time-zones.ts";

export type XpEventType =
  | "meal_logged"
  | "food_log_complete"
  | "protein_target_hit"
  | "water_target_hit"
  | "workout_finished"
  | "new_pr"
  | "rest_day_logged"
  | "coach_action"
  | "daily_quest"
  | "weekly_quest"
  | "perfect_day"
  | "friend_joined"
  | "streak_milestone"
  | "challenge_win"
  | "challenge_finish"
  | "train_together"
  | "can_scan"
  | "demo_grant"
  | "group_leader"
  | "muscle_level_up"
  | "core_closed";

export type XpEvent = {
  id: string;
  type: XpEventType;
  label?: string;
  date?: string; // YYYY-MM-DD of the logged activity
  timestamp?: number; // epoch ms when the activity occurred
  workoutId?: string;
  isPlannedRestDay?: boolean;
  amount?: number; // streak_milestone / demo_grant, and a partial workout_finished
};

export type XpLedgerEntry = {
  id: string;
  type: XpEventType;
  xp: number;
  everyday: boolean;
  date: string; // YYYY-MM-DD
  weekKey: string; // YYYY-Www
  monthKey: string; // YYYY-MM
  workoutId?: string;
  label: string;
  at: number;
};

export type StreakDayStatus = "secured" | "perfect" | "frozen" | "missed";

export type StreakMilestoneId = 7 | 30 | 50 | 100 | 365;

export type WalletReward = {
  id: string;
  milestoneDays?: StreakMilestoneId;
  source?: "streak" | "league" | "referral";
  kind?: "can" | "discount" | "merch" | "gift" | "points";
  title: string;
  detail: string;
  earnedAt: string;
  claimed: boolean;
  redeemed?: boolean;
  nonStimOnly?: boolean;
};

export type LeagueTier = "Bronze" | "Silver" | "Gold" | "Platinum" | "Diamond" | "Core";

export type LeagueMember = {
  id: string;
  name: string;
  initials: string;
  weeklyXp: number;
  isUser?: boolean;
};

export type SundayResult = {
  weekKey: string;
  fromTier: LeagueTier;
  toTier: LeagueTier;
  rank: number;
  outcome: "promoted" | "stayed" | "demoted";
  pointsWon: number;
  seen: boolean;
};

export type PrivacySettings = {
  visibility: "public" | "friends" | "private";
  leagues: boolean;
  shareWorkouts: boolean;
  sharePrs: boolean;
  shareStreak: boolean;
  shareLevel: boolean;
};

export type QueuedCelebration =
  | { id: string; kind: "level_up"; level: number; title: string; titleChanged: boolean }
  | { id: string; kind: "perfect_day" }
  | { id: string; kind: "streak_milestone"; days: StreakMilestoneId }
  | { id: string; kind: "league_promoted"; toTier: LeagueTier; rank: number; pointsWon: number };

export type BadgeFamily = "Consistency" | "Strength" | "Fuel" | "Explorer" | "Social";

export type BadgeDef = {
  id: string;
  name: string;
  family: BadgeFamily;
  /** How to earn it: an instruction, for a locked badge. */
  how: string;
  /**
   * What the member did, for an earned one (“You added your first friend”), on the celebration and the earned row.
   * Only the badges a first-week member can earn have one; the rest show `how` (badgeDoneLine in badge-list.ts).
   */
  done?: string;
};

export type DailyQuest = {
  id: string;
  title: string;
  detail: string;
  done: boolean;
  route: "/intake" | "/train" | "/today";
  action: "food" | "water" | "workout" | "rest";
};

export type WeeklyQuest = {
  id: string;
  title: string;
  progress: number;
  target: number;
  done: boolean;
};

export type GameState = {
  xp: number;
  weeklyXp: number;
  xpLedger: XpLedgerEntry[];
  activeDays: number;
  dayOffset: number; // demo day simulation offset
  /** The member's IANA time zone, for the day boundary. Missing: this device's. */
  timeZone?: string | undefined;
  streakDays: number;
  bestStreak: number;
  milestoneDays: number; // perfect days count double toward milestones
  streakLastSecuredDate: string | null;
  streakCalendar: Record<string, StreakDayStatus>;
  freezes: number;
  freezeEarnProgress: number; // counts toward next freeze every 7 streak days
  lastFreezeNotice: { date: string; remaining: number } | null;
  repairOffer: { missedDate: string; expiresAt: number; previousStreak: number } | null;
  lastRepairMonth: string | null;
  unlockedMilestones: StreakMilestoneId[];
  walletRewards: WalletReward[];
  badges: string[];
  leaderBadges?: GroupLeaderAward[];
  leagueTier: LeagueTier;
  leagueMembers: LeagueMember[];
  leaguePushTimestamps: number[];
  sundayResult: SundayResult | null;
  privacy: PrivacySettings;
  seenIntros: string[];
  queuedCelebrations: QueuedCelebration[];
  recapForceVisibleDate: string | null;
  friends: Array<{ id: string; name: string; initials: string; streak: number; level: number; activeToday: boolean }>;
  communityProgress: number;
  communityTarget: number;
  allDailyQuestsBonusDate: string | null;
};

export const DAILY_EVERYDAY_XP_CAP = 300;
export const MAX_FREEZES = 2;
/** Streak days that earn a freeze. */
export const FREEZE_EVERY_DAYS = 7;
export const FREEZE_COST_XP = 200;
export const REPAIR_WINDOW_MS = 24 * 3_600_000;

/** Each week the top of a league moves up a tier and the bottom moves down. */
export const LEAGUE_PROMOTED = 7;
export const LEAGUE_RELEGATED = 5;
export const LEAGUE_TIERS: LeagueTier[] = ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Core"];

/** A league's name to show: the stored tier is a code, the same in every language. */
export function leagueTierName(tier: LeagueTier): string {
  return tx(`game:tiers.${tier.toLowerCase()}`);
}

export const XP_RULES: Record<
  Exclude<XpEventType, "streak_milestone" | "demo_grant" | "muscle_level_up">,
  { xp: number; everyday: boolean; limit: number; scope: "day" | "workout" | "week" | "month" | "none"; label: string }
> = {
  meal_logged: { xp: 10, everyday: true, limit: 4, scope: "day", get label() { return tx("game:game.mealLogged"); } },
  food_log_complete: { xp: 20, everyday: true, limit: 1, scope: "day", get label() { return tx("game:game.fullDayLogged"); } },
  protein_target_hit: { xp: 25, everyday: true, limit: 1, scope: "day", get label() { return tx("game:game.proteinTargetHit"); } },
  water_target_hit: { xp: 10, everyday: true, limit: 1, scope: "day", get label() { return tx("game:game.waterTargetHit"); } },
  workout_finished: { xp: 50, everyday: true, limit: 2, scope: "day", get label() { return tx("game:game.workoutFinished"); } },
  new_pr: { xp: 10, everyday: true, limit: 3, scope: "workout", get label() { return tx("game:game.newPersonalRecord"); } },
  rest_day_logged: { xp: 15, everyday: true, limit: 1, scope: "day", get label() { return tx("game:game.plannedRestLogged"); } },
  coach_action: { xp: 10, everyday: true, limit: 2, scope: "day", get label() { return tx("game:game.coachSuggestionUsed"); } },
  daily_quest: { xp: 20, everyday: false, limit: 3, scope: "day", get label() { return tx("game:game.dailyQuestDone"); } },
  weekly_quest: { xp: 100, everyday: false, limit: 2, scope: "week", get label() { return tx("game:game.weeklyQuestDone"); } },
  core_closed: { xp: 10, everyday: true, limit: 4, scope: "day", get label() { return tx("game:game.coreClosed"); } },
  perfect_day: { xp: 50, everyday: false, limit: 1, scope: "day", get label() { return tx("game:game.perfectDay"); } },
  friend_joined: { xp: 100, everyday: false, limit: 10, scope: "month", get label() { return tx("game:game.friendJoined"); } },
  challenge_win: { xp: 30, everyday: false, limit: 5, scope: "week", get label() { return tx("game:game.n1v1Win"); } },
  challenge_finish: { xp: 20, everyday: false, limit: 5, scope: "week", get label() { return tx("game:game.challengeFinished"); } },
  train_together: { xp: 20, everyday: false, limit: 1, scope: "day", get label() { return tx("game:game.trainedTogether"); } },
  group_leader: { xp: 25, everyday: false, limit: 1, scope: "none", get label() { return tx("game:game.groupLeader"); } },
  can_scan: { xp: 0, everyday: false, limit: 0, scope: "none", get label() { return tx("game:game.canScan"); } },
};

export const STREAK_MILESTONES: Array<{
  days: StreakMilestoneId;
  title: string;
  xp: number;
  freezes: number;
  badgeId?: string;
  walletTitle?: string;
  walletDetail?: string;
  under16Detail?: string;
}> = [
  { days: 7, get title() { return tx("game:game.n7DayStreak"); }, xp: 100, freezes: 0, badgeId: "consistency-7" },
  {
    days: 30,
    get title() { return tx("game:game.n30DayStreak"); },
    xp: 300,
    freezes: 0,
    badgeId: "consistency-30",
    get walletTitle() { return tx("game:game.free4coreCanOfChoice"); },
    get walletDetail() { return tx("game:game.unlockedAt30StreakDays"); },
    get under16Detail() { return tx("game:game.unlockedAt30StreakDays2"); },
  },
  {
    days: 50,
    get title() { return tx("game:game.n50DayStreak"); },
    xp: 0,
    freezes: 0,
    get walletTitle() { return tx("game:game.n10OffNextShopOrder"); },
    get walletDetail() { return tx("game:game.unlockedAt50StreakDays"); },
  },
  {
    days: 100,
    get title() { return tx("game:game.n100Club"); },
    xp: 0,
    freezes: 0,
    badgeId: "consistency-100",
    get walletTitle() { return tx("game:game.n4coreMerchItem"); },
    get walletDetail() { return tx("game:game.unlockedAt100StreakDays"); },
  },
  {
    days: 365,
    get title() { return tx("game:game.fullYear"); },
    xp: 0,
    freezes: 0,
    badgeId: "consistency-365",
    get walletTitle() { return tx("game:game.n504coreGiftCardProfile"); },
    get walletDetail() { return tx("game:game.unlockedAt365StreakDays"); },
  },
];

export const BADGES: BadgeDef[] = [
  { id: "group-leader", get name() { return tx("game:game.groupLeader"); }, family: "Social", get how() { return tx("game:game.earnTheMostGroupXp"); }, get done() { return tx("game:game.earnTheMostGroupXpDone"); } },
  // Consistency
  { id: "consistency-7", get name() { return tx("game:game.firstWeek"); }, family: "Consistency", get how() { return tx("game:game.reachA7DayStreak"); }, get done() { return tx("game:game.reachA7DayStreakDone"); } },
  { id: "consistency-14", get name() { return tx("game:game.twoWeeksStrong"); }, family: "Consistency", get how() { return tx("game:game.reachA14DayStreak"); }, get done() { return tx("game:game.reachA14DayStreakDone"); } },
  { id: "consistency-30", get name() { return tx("game:game.monthLocked"); }, family: "Consistency", get how() { return tx("game:game.reachA30DayStreak"); }, get done() { return tx("game:game.reachA30DayStreakDone"); } },
  { id: "consistency-100", get name() { return tx("game:game.n100Club"); }, family: "Consistency", get how() { return tx("game:game.reachA100DayStreak"); }, get done() { return tx("game:game.reachA100DayStreakDone"); } },
  { id: "consistency-365", get name() { return tx("game:game.yearOf4core"); }, family: "Consistency", get how() { return tx("game:game.reachA365DayStreak"); }, get done() { return tx("game:game.reachA365DayStreakDone"); } },
  // Strength
  { id: "strength-first", get name() { return tx("game:game.firstSession"); }, family: "Strength", get how() { return tx("game:game.finishYourFirstLoggedWorkout"); }, get done() { return tx("game:game.finishYourFirstLoggedWorkoutDone"); } },
  { id: "strength-10", get name() { return tx("game:game.tenInTheBank"); }, family: "Strength", get how() { return tx("game:game.finish10Workouts"); }, get done() { return tx("game:game.finish10WorkoutsDone"); } },
  { id: "strength-pr", get name() { return tx("game:game.newCeiling"); }, family: "Strength", get how() { return tx("game:game.set3PersonalRecords"); }, get done() { return tx("game:game.set3PersonalRecordsDone"); } },
  { id: "strength-volume", get name() { return tx("game:game.heavyHitter"); }, family: "Strength", get how() { return tx("game:game.lift25000KgTotal"); }, get done() { return tx("game:game.lift25000KgTotalDone"); } },
  { id: "muscle-intermediate", get name() { return tx("game:game.building"); }, family: "Strength", get how() { return tx("game:game.reachIntermediateOnAnyMuscle"); }, get done() { return tx("game:game.reachIntermediateOnAnyMuscleDone"); } },
  { id: "muscle-advanced", get name() { return tx("game:game.wellBuilt"); }, family: "Strength", get how() { return tx("game:game.reachAdvancedOnAnyMuscle"); }, get done() { return tx("game:game.reachAdvancedOnAnyMuscleDone"); } },
  { id: "muscle-elite", get name() { return tx("game:game.elite"); }, family: "Strength", get how() { return tx("game:game.reachEliteOnAnyMuscle"); }, get done() { return tx("game:game.reachEliteOnAnyMuscleDone"); } },
  // Fuel
  { id: "fuel-protein-3", get name() { return tx("game:game.proteinRhythm"); }, family: "Fuel", get how() { return tx("game:game.hitYourProteinTarget3"); }, get done() { return tx("game:game.hitYourProteinTarget3Done"); } },
  { id: "fuel-protein-7", get name() { return tx("game:game.proteinWeek"); }, family: "Fuel", get how() { return tx("game:game.hitYourProteinTarget7"); }, get done() { return tx("game:game.hitYourProteinTarget7Done"); } },
  { id: "fuel-water-7", get name() { return tx("game:game.hydratedWeek"); }, family: "Fuel", get how() { return tx("game:game.hitYourWaterTarget7"); }, get done() { return tx("game:game.hitYourWaterTarget7Done"); } },
  { id: "fuel-perfect", get name() { return tx("game:game.all4Closed"); }, family: "Fuel", get how() { return tx("game:game.closeAll4CoresIn"); }, get done() { return tx("game:game.closeAll4CoresInDone"); } },
  // Explorer
  { id: "explorer-wearable", get name() { return tx("game:game.syncedUp"); }, family: "Explorer", get how() { return tx("game:game.connectAWatchOrApp"); }, get done() { return tx("game:game.connectAWatchOrAppDone"); } },
  { id: "explorer-programmes", get name() { return tx("game:game.programmeSwitcher"); }, family: "Explorer", get how() { return tx("game:game.try2TrainingProgrammes"); }, get done() { return tx("game:game.try2TrainingProgrammesDone"); } },
  { id: "explorer-all-prog", get name() { return tx("game:game.fullLibrary"); }, family: "Explorer", get how() { return tx("game:game.tryEveryTrainingProgramme"); }, get done() { return tx("game:game.tryEveryTrainingProgrammeDone"); } },
  { id: "explorer-coach", get name() { return tx("game:game.coached"); }, family: "Explorer", get how() { return tx("game:game.actOn3CoachSuggestions"); }, get done() { return tx("game:game.actOn3CoachSuggestionsDone"); } },
  // Social
  { id: "social-friend", get name() { return tx("game:game.firstFriend"); }, family: "Social", get how() { return tx("game:game.addYourFirstFriend"); }, get done() { return tx("game:game.addYourFirstFriendDone"); } },
  { id: "social-challenge", get name() { return tx("game:game.challengeWinner"); }, family: "Social", get how() { return tx("game:game.finishAWeeklyChallenge"); }, get done() { return tx("game:game.finishAWeeklyChallengeDone"); } },
  // Given out by the Monday league reset, in the database. The same four are in its migration. Gold and Diamond come
  // only with a move up into that league at a week's close (close_league), never for being placed in it.
  { id: "league-winner", get name() { return tx("game:game.leagueWinner"); }, family: "Social", get how() { return tx("game:game.finishFirstInYourWeekly"); }, get done() { return tx("game:game.finishFirstInYourWeeklyDone"); } },
  { id: "league-promoted", get name() { return tx("game:game.movingUp"); }, family: "Social", get how() { return tx("game:game.getPromotedToAHigher"); }, get done() { return tx("game:game.getPromotedToAHigherDone"); } },
  { id: "league-gold", get name() { return tx("game:game.goldLeague"); }, family: "Social", get how() { return tx("game:game.moveUpToGoldLeague"); }, get done() { return tx("game:game.moveUpToGoldLeagueDone"); } },
  { id: "league-diamond", get name() { return tx("game:game.diamondLeague"); }, family: "Social", get how() { return tx("game:game.moveUpToDiamondLeague"); }, get done() { return tx("game:game.moveUpToDiamondLeagueDone"); } },
  { id: "social-crew", get name() { return tx("game:game.groupStreak"); }, family: "Social", get how() { return tx("game:game.keepAGroupStreak"); }, get done() { return tx("game:game.keepAGroupStreakDone"); } },
];

export function dateKeyFrom(nowMs: number, dayOffset = 0, timeZone?: string): string {
  return wallClock(nowMs + dayOffset * 86_400_000, timeZone).date;
}

/** Day boundary is local midnight with a 03:00 grace window for late logs. */
export function effectiveStreakDate(nowMs = Date.now(), dayOffset = 0, timeZone?: string): string {
  return streakDay(nowMs + dayOffset * 86_400_000, timeZone);
}

export function isoWeekKey(dateStr: string): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return 50 * level * (level - 1);
}

/**
 * Level titles and the level each starts at. Rookie is only the first few days: a new title comes every few levels
 * early on, then less often as levels take longer.
 */
export const LEVEL_TITLES = [
  { from: 1, get title() { return tx("game:game.rookie"); } },
  { from: 4, get title() { return tx("game:game.regular"); } },
  { from: 7, get title() { return tx("game:game.grinder"); } },
  { from: 10, get title() { return tx("game:game.contender"); } },
  { from: 15, get title() { return tx("game:game.competitor"); } },
  { from: 20, get title() { return tx("game:game.athlete"); } },
  { from: 25, get title() { return tx("game:game.pro"); } },
  { from: 35, get title() { return tx("game:game.elite"); } },
  { from: 50, get title() { return tx("game:game.core"); } },
  { from: 75, get title() { return tx("game:game.legend"); } },
] as const;

/** "Levels 4 to 6" for each title, and "Level 75 and up" for the last. */
export function levelTitleRanges(): Array<{ title: string; from: number; to: number | null; label: string }> {
  return LEVEL_TITLES.map((t, i) => {
    const next = LEVEL_TITLES[i + 1];
    const to = next ? next.from - 1 : null;
    return { title: t.title, from: t.from, to, label: to === null ? tx("game:game.levelAndUp", { from: t.from }) : tx("game:game.levelsTo", { from: t.from, to }) };
  });
}

export function levelTitle(level: number): string {
  return [...LEVEL_TITLES].reverse().find((t) => level >= t.from)?.title ?? LEVEL_TITLES[0].title;
}

export function levelFromXp(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressXp: number;
  neededXp: number;
  pct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpForLevel(level + 1) <= safeXp) level += 1;
  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const progressXp = safeXp - currentLevelXp;
  const neededXp = Math.max(1, nextLevelXp - currentLevelXp);
  return {
    level,
    title: levelTitle(level),
    currentLevelXp,
    nextLevelXp,
    progressXp,
    neededXp,
    pct: Math.min(100, Math.round((progressXp / neededXp) * 100)),
  };
}

/** The parts of a scoring version an award needs (scoring.ts). */
export type AwardRules = { xp: typeof XP_RULES; dailyCap: number; milestones?: typeof STREAK_MILESTONES };

export function awardXp(
  state: GameState,
  event: XpEvent,
  nowMs = Date.now(),
  rules: AwardRules = { xp: XP_RULES, dailyCap: DAILY_EVERYDAY_XP_CAP },
): {
  state: GameState;
  awarded: number;
  reason?: string;
  leveledUp?: { from: number; to: number; title: string; titleChanged: boolean };
} {
  // Scanning or drinking a can NEVER awards XP.
  if (event.type === "can_scan") {
    return { state, awarded: 0, reason: tx("game:game.canScansEarnPointsOnly") };
  }
  // Idempotency by event id
  if (state.xpLedger.some((e) => e.id === event.id)) {
    return { state, awarded: 0, reason: tx("game:game.duplicateEvent") };
  }

  const effectiveNow = nowMs + state.dayOffset * 86_400_000;
  const today = dateKeyFrom(nowMs, state.dayOffset, state.timeZone);
  const eventDate = event.date ?? today;

  // Logs dated more than 24 hours ago earn no XP
  if (event.type !== "demo_grant" && event.type !== "streak_milestone") {
    if (typeof event.timestamp === "number" && effectiveNow - event.timestamp > 86_400_000) {
      return { state, awarded: 0, reason: tx("game:game.loggedMoreThan24Hours") };
    }
    const eventMs = dayStart(addDays(eventDate, 1), state.timeZone) - 1000;
    if (Number.isFinite(eventMs) && effectiveNow - eventMs > 86_400_000) {
      return { state, awarded: 0, reason: tx("game:game.loggedMoreThan24Hours") };
    }
  }

  // Rest day XP only for planned rest days
  if (event.type === "rest_day_logged" && event.isPlannedRestDay === false) {
    return { state, awarded: 0, reason: tx("game:game.plannedRestDaysOnly") };
  }

  const weekKey = isoWeekKey(eventDate);
  const monthKey = eventDate.slice(0, 7);

  let baseXp = 0;
  let everyday = false;
  let label = event.label ?? "";

  if (event.type === "streak_milestone" || event.type === "demo_grant" || event.type === "muscle_level_up") {
    // Fixed amounts from their own rules: streak milestones, demo grants and muscle level-ups (LEVEL_UP_XP).
    baseXp = Math.max(0, Math.round(event.amount ?? 0));
    everyday = false;
    label = event.label ?? (event.type === "streak_milestone" ? tx("game:game.streakMilestone") : event.type === "muscle_level_up" ? tx("game:game.newMuscleLevel") : tx("game:game.demoXp"));
  } else {
    const rule = rules.xp[event.type];
    // A workout finished early earns its share of the full award (amount), never more.
    baseXp = event.type === "workout_finished" && event.amount !== undefined ? Math.max(0, Math.min(rule.xp, Math.round(event.amount))) : rule.xp;
    everyday = rule.everyday;
    label = event.label ?? rule.label;

    if (rule.scope === "day") {
      const count = state.xpLedger.filter((e) => e.type === event.type && e.date === eventDate).length;
      if (count >= rule.limit) return { state, awarded: 0, reason: tx("game:game.dailyActionLimitReached") };
    } else if (rule.scope === "workout") {
      const wid = event.workoutId ?? eventDate;
      const count = state.xpLedger.filter((e) => e.type === event.type && (e.workoutId ?? e.date) === wid).length;
      if (count >= rule.limit) return { state, awarded: 0, reason: tx("game:game.workoutPrLimitReached") };
    } else if (rule.scope === "week") {
      const count = state.xpLedger.filter((e) => e.type === event.type && e.weekKey === weekKey).length;
      if (count >= rule.limit) return { state, awarded: 0, reason: tx("game:game.weeklyLimitReached") };
    } else if (rule.scope === "month") {
      const count = state.xpLedger.filter((e) => e.type === event.type && e.monthKey === monthKey).length;
      if (count >= rule.limit) return { state, awarded: 0, reason: tx("game:game.monthlyLimitReached") };
    }
  }

  let granted = baseXp;
  if (everyday) {
    const everydayToday = state.xpLedger
      .filter((e) => e.everyday && e.date === eventDate)
      .reduce((sum, e) => sum + e.xp, 0);
    const room = Math.max(0, rules.dailyCap - everydayToday);
    granted = Math.min(baseXp, room);
    if (granted <= 0) return { state, awarded: 0, reason: tx("game:game.dailyXpEverydayCapReached", { dailyCap: rules.dailyCap }) };
  }

  if (granted <= 0) return { state, awarded: 0 };

  const beforeLevel = levelFromXp(state.xp);
  const nextXp = state.xp + granted;
  const afterLevel = levelFromXp(nextXp);
  const nextWeeklyXp = state.weeklyXp + granted;

  const entry: XpLedgerEntry = {
    id: event.id,
    type: event.type,
    xp: granted,
    everyday,
    date: eventDate,
    weekKey,
    monthKey,
    ...(event.workoutId ? { workoutId: event.workoutId } : {}),
    label,
    at: effectiveNow,
  };

  const updatedMembers = state.leagueMembers.map((m) =>
    m.isUser ? { ...m, weeklyXp: nextWeeklyXp } : m,
  );

  const leveledUp =
    afterLevel.level > beforeLevel.level
      ? {
          from: beforeLevel.level,
          to: afterLevel.level,
          title: afterLevel.title,
          titleChanged: afterLevel.title !== beforeLevel.title,
        }
      : undefined;

  return {
    state: {
      ...state,
      xp: nextXp,
      weeklyXp: nextWeeklyXp,
      xpLedger: [entry, ...state.xpLedger].slice(0, 200),
      leagueMembers: updatedMembers,
    },
    awarded: granted,
    ...(leveledUp ? { leveledUp } : {}),
  };
}

export function xpEarnedOnDate(state: GameState, dateStr: string): number {
  return state.xpLedger.filter((e) => e.date === dateStr).reduce((sum, e) => sum + e.xp, 0);
}

export function everydayXpOnDate(state: GameState, dateStr: string): number {
  return state.xpLedger.filter((e) => e.everyday && e.date === dateStr).reduce((sum, e) => sum + e.xp, 0);
}

export function secureStreakDay(
  state: GameState,
  opts: { perfect?: boolean; under16?: boolean; nowMs?: number; rules?: AwardRules; /** The day to secure, when it is not the one this moment counts for. */ date?: string } = {},
): {
  state: GameState;
  newlySecured: boolean;
  newMilestones: StreakMilestoneId[];
  milestoneXp: number;
} {
  const nowMs = opts.nowMs ?? Date.now();
  const today = opts.date ?? effectiveStreakDate(nowMs, state.dayOffset, state.timeZone);
  const prevStatus = state.streakCalendar[today];
  const alreadySecured = prevStatus === "secured" || prevStatus === "perfect";

  let nextStreak = state.streakDays;
  let nextBest = state.bestStreak;
  let nextMilestoneDays = state.milestoneDays;
  let nextActiveDays = state.activeDays;
  let nextFreezes = state.freezes;
  let nextFreezeProgress = state.freezeEarnProgress;

  if (!alreadySecured) {
    nextStreak = state.streakDays + 1;
    nextBest = Math.max(state.bestStreak, nextStreak);
    nextMilestoneDays = state.milestoneDays + 1;
    nextActiveDays = state.activeDays + 1;
    nextFreezeProgress = state.freezeEarnProgress + 1;
    if (nextFreezeProgress >= FREEZE_EVERY_DAYS) {
      nextFreezeProgress -= FREEZE_EVERY_DAYS;
      nextFreezes = Math.min(MAX_FREEZES, nextFreezes + 1);
    }
  } else if (opts.perfect && prevStatus !== "perfect") {
    // Upgrading today from secured to perfect adds the second milestone day
    nextMilestoneDays = state.milestoneDays;
  }

  const nextCalendar: Record<string, StreakDayStatus> = {
    ...state.streakCalendar,
    [today]: opts.perfect || prevStatus === "perfect" ? "perfect" : "secured",
  };

  let nextState: GameState = {
    ...state,
    streakDays: nextStreak,
    bestStreak: nextBest,
    milestoneDays: nextMilestoneDays,
    activeDays: nextActiveDays,
    freezes: nextFreezes,
    freezeEarnProgress: nextFreezeProgress,
    streakLastSecuredDate: today,
    streakCalendar: nextCalendar,
    repairOffer: state.repairOffer,
  };

  const milestoneRes = applyStreakMilestones(nextState, { under16: Boolean(opts.under16), nowMs, ...(opts.rules ? { rules: opts.rules } : {}) });
  return {
    state: milestoneRes.state,
    newlySecured: !alreadySecured,
    newMilestones: milestoneRes.newMilestones,
    milestoneXp: milestoneRes.milestoneXp,
  };
}

export function applyStreakMilestones(
  state: GameState,
  opts: { under16?: boolean; nowMs?: number; rules?: AwardRules } = {},
): { state: GameState; newMilestones: StreakMilestoneId[]; milestoneXp: number } {
  const nowMs = opts.nowMs ?? Date.now();
  const today = dateKeyFrom(nowMs, state.dayOffset, state.timeZone);
  let cur = state;
  const newMilestones: StreakMilestoneId[] = [];
  let milestoneXp = 0;

  const effectiveCount = cur.streakDays;
  for (const m of opts.rules?.milestones ?? STREAK_MILESTONES) {
    if (effectiveCount >= m.days && !cur.unlockedMilestones.includes(m.days)) {
      newMilestones.push(m.days);
      const badges = m.badgeId && !cur.badges.includes(m.badgeId) ? [...cur.badges, m.badgeId] : cur.badges;
      const freezes = Math.min(MAX_FREEZES, cur.freezes + m.freezes);
      const walletRewards = m.walletTitle
        ? [
            {
              id: `streak-reward-${m.days}`,
              milestoneDays: m.days,
              source: "streak" as const,
              kind: (m.days === 30 ? "can" : m.days === 50 ? "discount" : m.days === 100 ? "merch" : "gift") as "can" | "discount" | "merch" | "gift",
              title: m.walletTitle,
              detail: opts.under16 && m.under16Detail ? m.under16Detail : (m.walletDetail ?? ""),
              earnedAt: today,
              claimed: false,
              redeemed: false,
              ...(opts.under16 && m.days === 30 ? { nonStimOnly: true } : {}),
            },
            ...cur.walletRewards.filter((w) => w.milestoneDays !== m.days),
          ]
        : cur.walletRewards;

      cur = {
        ...cur,
        unlockedMilestones: [...cur.unlockedMilestones, m.days],
        badges,
        freezes,
        walletRewards,
        queuedCelebrations: [...cur.queuedCelebrations, { id: `streak-${m.days}`, kind: "streak_milestone", days: m.days }],
      };

      if (m.xp > 0) {
        const res = awardXp(
          cur,
          { id: `streak-milestone-${m.days}`, type: "streak_milestone", amount: m.xp, label: m.title, date: today },
          nowMs,
          opts.rules,
        );
        cur = res.state;
        milestoneXp += res.awarded;
      }
    }
  }

  return { state: cur, newMilestones, milestoneXp };
}

export function applyMissedDay(
  state: GameState,
  missedDate: string,
  nowMs = Date.now(),
): { state: GameState; outcome: "frozen" | "broken" } {
  if (state.streakCalendar[missedDate] === "frozen" || state.streakCalendar[missedDate] === "missed" || state.streakCalendar[missedDate] === "secured" || state.streakCalendar[missedDate] === "perfect") return { state, outcome: state.streakCalendar[missedDate] === "missed" ? "broken" : "frozen" };
  if (state.freezes > 0) {
    const remaining = state.freezes - 1;
    return {
      outcome: "frozen",
      state: {
        ...state,
        freezes: remaining,
        streakCalendar: { ...state.streakCalendar, [missedDate]: "frozen" },
        lastFreezeNotice: { date: missedDate, remaining },
        repairOffer: null,
      },
    };
  }
  const effectiveNow = nowMs + state.dayOffset * 86_400_000;
  const monthKey = missedDate.slice(0, 7);
  const canRepair = state.streakDays > 0;
  return {
    outcome: "broken",
    state: {
      ...state,
      streakDays: 0,
      streakCalendar: { ...state.streakCalendar, [missedDate]: "missed" },
      lastFreezeNotice: null,
      repairOffer: canRepair
        ? { missedDate, expiresAt: Math.min(effectiveNow, dayStart(addDays(missedDate, 1), state.timeZone)) + REPAIR_WINDOW_MS, previousStreak: state.streakDays }
        : null,
    },
  };
}

export function expireStreakRepair(state: GameState, nowMs = Date.now()): GameState {
  const effectiveNow = nowMs + state.dayOffset * 86_400_000;
  return state.repairOffer && effectiveNow >= state.repairOffer.expiresAt ? { ...state, repairOffer: null, milestoneDays: state.streakDays, freezeEarnProgress: 0 } : state;
}

export function repairStreak(state: GameState, closedCores: number, nowMs = Date.now()): { ok: boolean; state: GameState; reason?: string } {
  const next = expireStreakRepair(state, nowMs);
  if (!next.repairOffer) return { ok: false, state: next, reason: tx("game:game.the24HourRepairWindow") };
  if (closedCores < 2) return { ok: false, state: next, reason: tx("game:game.close2CoresTodayTo") };
  const today = dateKeyFrom(nowMs, next.dayOffset, next.timeZone);
  const days = next.repairOffer.previousStreak + (next.streakCalendar[today] === "secured" || next.streakCalendar[today] === "perfect" ? 1 : 0);
  return { ok: true, state: { ...next, streakDays: days, bestStreak: Math.max(next.bestStreak, days), milestoneDays: days, streakCalendar: { ...next.streakCalendar, [next.repairOffer.missedDate]: "frozen" }, repairOffer: null } };
}

export function buyFreeze(state: GameState): { ok: boolean; state: GameState; reason?: string } {
  if (state.freezes >= MAX_FREEZES) return { ok: false, state, reason: tx("game:game.youAlreadyHold2Freezes") };
  if (state.xp < FREEZE_COST_XP) return { ok: false, state, reason: tx("game:game.earn200XpToBuy") };
  return { ok: true, state: { ...state, xp: state.xp - FREEZE_COST_XP, freezes: state.freezes + 1 } };
}

/**
 * Marks the days missed since the last one secured, using freezes as it goes. A day is not over until 3am the next
 * morning. `today` is the day in progress, when it is not simply the one on the member's clock.
 */
export function reconcileStreak(state: GameState, nowMs = Date.now(), today?: string): GameState {
  let next = expireStreakRepair(state, nowMs);
  const now = today ?? effectiveStreakDate(nowMs, next.dayOffset, next.timeZone);
  const last = next.streakLastSecuredDate;
  if (!last || last >= now || next.streakDays === 0) return next;
  let key = addDays(last, 1);
  for (let i = 0; i < 370 && key < now; i++, key = addDays(key, 1)) {
    next = applyMissedDay(next, key, nowMs).state;
    if (next.streakDays === 0) break;
  }
  return expireStreakRepair(next, nowMs);
}

export function nextStreakMilestone(streakDays: number, milestoneDays: number) {
  const count = streakDays;
  const next = STREAK_MILESTONES.find((m) => m.days > count) ?? STREAK_MILESTONES[STREAK_MILESTONES.length - 1]!;
  return {
    ...next,
    remaining: Math.max(0, next.days - count),
    pct: Math.min(100, Math.round((count / next.days) * 100)),
  };
}

export function rankedLeague(members: LeagueMember[]): Array<LeagueMember & { rank: number; zone: "promote" | "safe" | "demote" }> {
  const sorted = [...members].sort((a, b) => b.weeklyXp - a.weeklyXp || a.name.localeCompare(b.name));
  return sorted.map((m, idx) => {
    const rank = idx + 1;
    const zone = rank <= LEAGUE_PROMOTED ? "promote" : rank > sorted.length - LEAGUE_RELEGATED ? "demote" : "safe";
    return { ...m, rank, zone };
  });
}

export function resolveSundayLeague(state: GameState, nowMs = Date.now()): { state: GameState; result: SundayResult } {
  const ranked = rankedLeague(state.leagueMembers);
  const me = ranked.find((m) => m.isUser);
  const rank = me?.rank ?? 15;
  const tierIdx = LEAGUE_TIERS.indexOf(state.leagueTier);

  let outcome: SundayResult["outcome"] = "stayed";
  let toTier = state.leagueTier;
  if (rank <= LEAGUE_PROMOTED && tierIdx < LEAGUE_TIERS.length - 1) {
    outcome = "promoted";
    toTier = LEAGUE_TIERS[tierIdx + 1]!;
  } else if (rank > ranked.length - LEAGUE_RELEGATED && tierIdx > 0) {
    outcome = "demoted";
    toTier = LEAGUE_TIERS[tierIdx - 1]!;
  }

  const pointsWon = rank === 1 ? 30 : rank === 2 ? 20 : rank === 3 ? 10 : 0;
  const weekKey = isoWeekKey(dateKeyFrom(nowMs, state.dayOffset));
  const result: SundayResult = {
    weekKey,
    fromTier: state.leagueTier,
    toTier,
    rank,
    outcome,
    pointsWon,
    seen: false,
  };

  const nextBadges =
    (toTier === "Gold" || toTier === "Platinum" || toTier === "Diamond" || toTier === "Core") &&
    !state.badges.includes("social-crew")
      ? [...state.badges, "social-crew"]
      : state.badges;

  return {
    result,
    state: {
      ...state,
      leagueTier: toTier,
      sundayResult: result,
      badges: nextBadges,
    },
  };
}

export function buildDailyQuests(input: {
  hasBreakfast: boolean;
  hasLunch: boolean;
  protein: number;
  proteinTarget: number;
  waterMl: number;
  waterTargetMl: number;
  isTrainingDay: boolean;
  workoutLoggedToday: boolean;
  restDayLogged: boolean;
  nextSessionTitle: string;
}): DailyQuest[] {
  const quests: DailyQuest[] = [];

  quests.push({
    id: "dq-breakfast",
    title: tx("game:game.logBreakfast"),
    detail: input.hasBreakfast ? tx("game:game.loggedToday") : tx("game:game.startYourFoodLog"),
    done: input.hasBreakfast,
    route: "/intake",
    action: "food",
  });

  quests.push({
    id: "dq-lunch",
    title: tx("game:game.logLunch"),
    detail: input.hasLunch ? tx("game:game.loggedToday") : tx("game:game.addYourMiddayMeal"),
    done: input.hasLunch,
    route: "/intake",
    action: "food",
  });

  if (input.isTrainingDay) {
    quests.push({
      id: "dq-session",
      title: tx("game:game.finish", { nextSessionTitle: input.nextSessionTitle }),
      detail: input.workoutLoggedToday ? tx("game:game.sessionDone") : tx("game:game.logTodaySSession"),
      done: input.workoutLoggedToday,
      route: "/train",
      action: "workout",
    });
  } else if (input.protein < input.proteinTarget) {
    quests.push({
      id: "dq-protein",
      title: tx("game:game.hitGProtein", { proteinTarget: Math.round(input.proteinTarget) }),
      detail: tx("game:game.ofG", { protein: Math.round(input.protein), proteinTarget: Math.round(input.proteinTarget) }),
      done: input.protein >= input.proteinTarget,
      route: "/intake",
      action: "food",
    });
  } else {
    quests.push({
      id: "dq-water",
      title: tx("game:game.drinkLWater", { value: (input.waterTargetMl / 1000).toFixed(1) }),
      detail: tx("game:game.ofL", { value: (input.waterMl / 1000).toFixed(1), value2: (input.waterTargetMl / 1000).toFixed(1) }),
      done: input.waterMl >= input.waterTargetMl,
      route: "/today",
      action: "water",
    });
  }

  return quests.slice(0, 3);
}

export function canSendLeaguePush(timestamps: number[], nowMs = Date.now()): boolean {
  const weekMs = 7 * 86_400_000;
  return timestamps.filter((t) => nowMs - t < weekMs).length < 2;
}

export function buildWeeklyQuests(input: {
  sessionsThisWeek: number;
  trainingDaysTarget: number;
  proteinDaysHit: number;
}): WeeklyQuest[] {
  const trainTarget = Math.max(2, Math.min(6, input.trainingDaysTarget));
  return [
    {
      id: "wq-train",
      title: tx("game:game.trainTimes", { trainTarget }),
      progress: Math.min(trainTarget, input.sessionsThisWeek),
      target: trainTarget,
      done: input.sessionsThisWeek >= trainTarget,
    },
    {
      id: "wq-protein",
      title: tx("game:game.hitProtein5Days"),
      progress: Math.min(5, input.proteinDaysHit),
      target: 5,
      done: input.proteinDaysHit >= 5,
    },
  ];
}

const DEMO_LEAGUE_NAMES = [
  "Callum", "Priya", "Theo", "Hannah", "Dev", "Maya", "Owen", "Nadia", "Kieran", "Chloe",
  "Rory", "Amina", "Sam", "Freya", "Liam", "Zara", "Ben", "Sienna", "Toby", "Leila",
  "Jack", "Imogen", "Marcus", "Grace", "Elliot", "Ruby", "Noah", "Esme", "Dylan",
];

export function seedGoldLeague(userName: string, userWeeklyXp: number): LeagueMember[] {
  const initials = userName.split(" ").map((p) => p[0] ?? "").join("").slice(0, 2).toUpperCase() || "JM";
  // Place Jake at 6th of 30 (5 members above him, 24 below)
  const topScores = [
    userWeeklyXp + 240,
    userWeeklyXp + 185,
    userWeeklyXp + 130,
    userWeeklyXp + 75,
    userWeeklyXp + 35,
  ];
  const belowScores = [
    userWeeklyXp - 25, userWeeklyXp - 55, userWeeklyXp - 85, userWeeklyXp - 110, userWeeklyXp - 140,
    userWeeklyXp - 165, userWeeklyXp - 195, userWeeklyXp - 220, userWeeklyXp - 245, userWeeklyXp - 270,
    userWeeklyXp - 295, userWeeklyXp - 320, userWeeklyXp - 345, userWeeklyXp - 370, userWeeklyXp - 395,
    userWeeklyXp - 420, userWeeklyXp - 450, userWeeklyXp - 480, userWeeklyXp - 510, userWeeklyXp - 540,
    userWeeklyXp - 575, userWeeklyXp - 610, userWeeklyXp - 640, userWeeklyXp - 675,
  ];
  const others: LeagueMember[] = DEMO_LEAGUE_NAMES.map((name, i) => {
    const xp = i < 5 ? topScores[i]! : Math.max(40, belowScores[i - 5]!);
    return {
      id: `demo-lg-${i + 1}`,
      name,
      initials: name.slice(0, 2).toUpperCase(),
      weeklyXp: xp,
    };
  });
  return [
    ...others,
    { id: "user-self", name: tx("game:game.you", { value: userName.split(" ")[0] ?? tx("game:game.youFallback") }), initials, weeklyXp: userWeeklyXp, isUser: true },
  ];
}

export function seedJakeGameState(nowMs = Date.now()): GameState {
  const calendar: Record<string, StreakDayStatus> = {};
  // Seed 23 consecutive streak days ending yesterday (some perfect days)
  for (let i = 1; i <= 23; i += 1) {
    const d = dateKeyFrom(nowMs, -i);
    calendar[d] = i % 4 === 0 ? "perfect" : "secured";
  }
  const today = dateKeyFrom(nowMs, 0);
  const weekKey = isoWeekKey(today);
  const monthKey = today.slice(0, 7);
  const userWeeklyXp = 820;

  // Seed today's ledger with 2 meals + 1 daily quest already done (lunch)
  const seededLedger: XpLedgerEntry[] = [
    { id: `seed-meal-1-${today}`, type: "meal_logged", xp: 10, everyday: true, date: today, weekKey, monthKey, label: tx("game:game.breakfastLogged"), at: nowMs - 6 * 3_600_000 },
    { id: `seed-meal-2-${today}`, type: "meal_logged", xp: 10, everyday: true, date: today, weekKey, monthKey, label: tx("game:game.lunchLogged"), at: nowMs - 2 * 3_600_000 },
    { id: `seed-dq-1-${today}`, type: "daily_quest", xp: 20, everyday: false, date: today, weekKey, monthKey, label: tx("game:game.dailyQuestLogLunch"), at: nowMs - 2 * 3_600_000 },
    { id: `seed-dq-2-${today}`, type: "daily_quest", xp: 20, everyday: false, date: today, weekKey, monthKey, label: tx("game:game.dailyQuestMorningFuel"), at: nowMs - 5 * 3_600_000 },
  ];

  return {
    xp: 7040, // Level 12 Contender (6,600 to 7,800)
    weeklyXp: userWeeklyXp,
    xpLedger: seededLedger,
    activeDays: 23,
    dayOffset: 0,
    streakDays: 23,
    bestStreak: 31,
    milestoneDays: 28,
    streakLastSecuredDate: dateKeyFrom(nowMs, -1),
    streakCalendar: calendar,
    freezes: 1,
    freezeEarnProgress: 2,
    lastFreezeNotice: null,
    repairOffer: null,
    lastRepairMonth: null,
    unlockedMilestones: [7],
    walletRewards: [
      {
        id: "wallet-league-silver",
        source: "league",
        kind: "points",
        title: tx("game:game.silverLeague2ndPlace"),
        detail: tx("game:game.n20BonusPointsBankedFrom"),
        earnedAt: dateKeyFrom(nowMs, -3),
        claimed: true,
        redeemed: true,
      },
      {
        id: "wallet-ref-1",
        source: "referral",
        kind: "can",
        title: tx("game:game.friendInviteBonusCan"),
        detail: tx("game:game.earnedWhenCallumJoinedFrom"),
        earnedAt: dateKeyFrom(nowMs, -8),
        claimed: false,
        redeemed: false,
      },
    ],
    badges: [
      "consistency-7",
      "consistency-14",
      "strength-first",
      "strength-10",
      "strength-pr",
      "fuel-protein-3",
      "fuel-perfect",
      "explorer-wearable",
      "social-crew",
    ],
    leagueTier: "Gold",
    leagueMembers: seedGoldLeague(tx("game:game.jakeMorgan"), userWeeklyXp),
    leaguePushTimestamps: [],
    sundayResult: null,
    privacy: {
      visibility: "friends",
      leagues: true,
      shareWorkouts: true,
      sharePrs: true,
      shareStreak: true,
      shareLevel: true,
    },
    seenIntros: ["quests", "badges", "leagues"],
    queuedCelebrations: [],
    recapForceVisibleDate: null,
    friends: [
      { id: "fr-1", name: tx("game:game.callumReid"), initials: "CR", streak: 19, level: 11, activeToday: true },
      { id: "fr-2", name: tx("game:game.priyaShah"), initials: "PS", streak: 34, level: 15, activeToday: true },
      { id: "fr-3", name: tx("game:game.theoBrooks"), initials: "TB", streak: 9, level: 8, activeToday: false },
    ],
    communityProgress: 18420,
    communityTarget: 25000,
    allDailyQuestsBonusDate: null,
  };
}

export function freshUserGameState(nowMs = Date.now()): GameState {
  return {
    xp: 0,
    weeklyXp: 0,
    xpLedger: [],
    activeDays: 0,
    dayOffset: 0,
    streakDays: 0,
    bestStreak: 0,
    milestoneDays: 0,
    streakLastSecuredDate: null,
    streakCalendar: {},
    freezes: 0,
    freezeEarnProgress: 0,
    lastFreezeNotice: null,
    repairOffer: null,
    lastRepairMonth: null,
    unlockedMilestones: [],
    walletRewards: [],
    badges: [],
    leagueTier: "Bronze",
    leagueMembers: seedGoldLeague("You", 0),
    leaguePushTimestamps: [],
    sundayResult: null,
    privacy: {
      visibility: "friends",
      leagues: true,
      shareWorkouts: true,
      sharePrs: true,
      shareStreak: true,
      shareLevel: true,
    },
    seenIntros: [],
    queuedCelebrations: [],
    recapForceVisibleDate: null,
    friends: [],
    communityProgress: 18420,
    communityTarget: 25000,
    allDailyQuestsBonusDate: null,
  };
}

export type GroupXp = { memberId: string; xp: number; at: number; id?: string };
export type LeaderWindow = { start: number; end: number };
export type GroupLeaderAward = LeaderWindow & { id: string; groupId: string; groupName: string; memberId: string; name: string; xp: number; seen: boolean; inviteCode: string };
const LEADER_ANCHOR_DAY = Date.UTC(2026, 11, 2);
const CIVIL_DAY_MS = 86_400_000;

function ukDay(now: number): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Date.UTC(part("year"), part("month") - 1, part("day"));
}
function ukNine(day: number): number {
  const utc = day + 9 * 3_600_000;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(utc));
  return utc - (hour - 9) * 3_600_000;
}
/** Alternate UK calendar days; a clock change makes elapsed duration 47 or 49 hours. */
export function groupLeaderWindow(now: number): LeaderWindow {
  const day = ukDay(now);
  let index = Math.floor((day - LEADER_ANCHOR_DAY) / (2 * CIVIL_DAY_MS));
  if (now < ukNine(LEADER_ANCHOR_DAY + index * 2 * CIVIL_DAY_MS)) index -= 1;
  return { start: ukNine(LEADER_ANCHOR_DAY + index * 2 * CIVIL_DAY_MS), end: ukNine(LEADER_ANCHOR_DAY + (index + 1) * 2 * CIVIL_DAY_MS) };
}
export function previousLeaderWindow(now: number): LeaderWindow {
  const current = groupLeaderWindow(now);
  return groupLeaderWindow(current.start - 1);
}
export function nextLeaderLabel(now: number): string {
  const end = groupLeaderWindow(now).end;
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long" }).format(end);
  return tx("game:game.nextLeaderPickedAt09", { day });
}
export function groupLeaderStandings(members: Array<{ id: string; joinedAt?: number }>, events: GroupXp[], window: LeaderWindow) {
  return members.map((member) => {
    const eligible = events.filter((e) => e.memberId === member.id && e.xp > 0 && e.at >= Math.max(window.start, member.joinedAt ?? window.start) && e.at < window.end).sort((a,b) => a.at - b.at);
    return { memberId: member.id, xp: eligible.reduce((sum,e) => sum + e.xp, 0), reachedAt: eligible.at(-1)?.at ?? Infinity };
  }).sort((a,b) => b.xp - a.xp || a.reachedAt - b.reachedAt || a.memberId.localeCompare(b.memberId));
}
export function pickGroupLeader(members: Array<{ id: string; joinedAt?: number }>, events: GroupXp[], window: LeaderWindow) {
  const top = groupLeaderStandings(members, events, window)[0];
  return top && top.xp > 0 ? top : null;
}
export function recordGroupLeaderBadge(game: GameState, award: GroupLeaderAward, now = Date.now()): GameState {
  if ((game.leaderBadges ?? []).some((b) => b.id === award.id)) return game;
  const next = awardXp(game, { id: `leader-xp-${award.id}`, type: "group_leader", timestamp: now }, now);
  return { ...next.state, badges: Array.from(new Set([...game.badges, "group-leader"])), leaderBadges: [...(game.leaderBadges ?? []), award] };
}
export function badgeCount(game: GameState, id: string): number {
  return id === "group-leader" ? (game.leaderBadges ?? []).length : game.badges.includes(id) ? 1 : 0;
}

export type StreakSummary = {
  days: number;
  title: string;
  /** Whether today is already secured, and what keeps the streak going. */
  status: string;
  securedToday: boolean;
  best: string;
  /** The next milestone, or null once the last one is reached. */
  next: { title: string; remaining: number; pct: number; line: string } | null;
  freezes: string;
};

/** The streak sheet: where the streak stands today, the best run, the next milestone and freezes. */
export function streakSummary(input: { streakDays: number; bestStreak: number; freezes: number; securedOn: string | null; today: string }): StreakSummary {
  const days = Math.max(0, input.streakDays);
  const securedToday = input.securedOn === input.today;
  const dayWord = (n: number) => (n === 1 ? "day" : "days");
  const status = securedToday
    ? tx("game:game.todayIsSecuredLogAgain")
    : days > 0
      ? tx("game:game.logAMealHitYour")
      : tx("game:game.logAMealHitYour2");
  const last = STREAK_MILESTONES[STREAK_MILESTONES.length - 1]!;
  const milestone = days >= last.days ? null : nextStreakMilestone(days, 0);
  const best = Math.max(input.bestStreak, days);
  return {
    days,
    title: days > 0 ? tx("game:game.inARow", { days, dayWord: dayWord(days) }) : tx("game:game.noStreakYet"),
    status,
    securedToday,
    best: tx("game:game.best", { best, dayWord: dayWord(best) }),
    next: milestone
      ? { title: milestone.title, remaining: milestone.remaining, pct: milestone.pct, line: tx("game:game.toYour", { remaining: milestone.remaining, dayWord: dayWord(milestone.remaining), title: milestone.title }) }
      : null,
    freezes: tx("game:game.ofFreezesAFreezeCovers", { freezes: input.freezes, MAX_FREEZES }),
  };
}
