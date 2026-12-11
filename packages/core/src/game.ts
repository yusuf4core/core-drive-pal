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
  how: string;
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

export const XP_RULES: Record<
  Exclude<XpEventType, "streak_milestone" | "demo_grant" | "muscle_level_up">,
  { xp: number; everyday: boolean; limit: number; scope: "day" | "workout" | "week" | "month" | "none"; label: string }
> = {
  meal_logged: { xp: 10, everyday: true, limit: 4, scope: "day", label: "Meal logged" },
  food_log_complete: { xp: 20, everyday: true, limit: 1, scope: "day", label: "Full day logged" },
  protein_target_hit: { xp: 25, everyday: true, limit: 1, scope: "day", label: "Protein target hit" },
  water_target_hit: { xp: 10, everyday: true, limit: 1, scope: "day", label: "Water target hit" },
  workout_finished: { xp: 50, everyday: true, limit: 2, scope: "day", label: "Workout finished" },
  new_pr: { xp: 10, everyday: true, limit: 3, scope: "workout", label: "New personal record" },
  rest_day_logged: { xp: 15, everyday: true, limit: 1, scope: "day", label: "Planned rest logged" },
  coach_action: { xp: 10, everyday: true, limit: 2, scope: "day", label: "Coach suggestion used" },
  daily_quest: { xp: 20, everyday: false, limit: 3, scope: "day", label: "Daily quest done" },
  weekly_quest: { xp: 100, everyday: false, limit: 2, scope: "week", label: "Weekly quest done" },
  core_closed: { xp: 10, everyday: true, limit: 4, scope: "day", label: "Core closed" },
  perfect_day: { xp: 50, everyday: false, limit: 1, scope: "day", label: "Perfect day" },
  friend_joined: { xp: 100, everyday: false, limit: 10, scope: "month", label: "Friend joined" },
  challenge_win: { xp: 50, everyday: false, limit: 5, scope: "week", label: "Challenge winner" },
  challenge_finish: { xp: 20, everyday: false, limit: 5, scope: "week", label: "Challenge finished" },
  train_together: { xp: 20, everyday: false, limit: 2, scope: "day", label: "Trained together" },
  group_leader: { xp: 25, everyday: false, limit: 1, scope: "none", label: "Group leader" },
  can_scan: { xp: 0, everyday: false, limit: 0, scope: "none", label: "Can scan" },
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
  { days: 7, title: "7-day streak", xp: 100, freezes: 0, badgeId: "consistency-7" },
  {
    days: 30,
    title: "30-day streak",
    xp: 300,
    freezes: 0,
    badgeId: "consistency-30",
    walletTitle: "Free 4Core can of choice",
    walletDetail: "Unlocked at 30 streak days. Claim any can.",
    under16Detail: "Unlocked at 30 streak days. Non-stim cans only (under 16).",
  },
  {
    days: 50,
    title: "50-day streak",
    xp: 0,
    freezes: 0,
    walletTitle: "10% off next shop order",
    walletDetail: "Unlocked at 50 streak days. Use code STREAK10.",
  },
  {
    days: 100,
    title: "100 Club",
    xp: 0,
    freezes: 0,
    badgeId: "consistency-100",
    walletTitle: "4Core merch item",
    walletDetail: "Unlocked at 100 streak days. 100 Club edition.",
  },
  {
    days: 365,
    title: "Full year",
    xp: 0,
    freezes: 0,
    badgeId: "consistency-365",
    walletTitle: "£50 4Core gift card + profile frame",
    walletDetail: "Unlocked at 365 streak days.",
  },
];

export const BADGES: BadgeDef[] = [
  { id: "group-leader", name: "Group leader", family: "Social", how: "Earn the most group XP over 48 hours" },
  // Consistency
  { id: "consistency-7", name: "First week", family: "Consistency", how: "Reach a 7-day streak" },
  { id: "consistency-14", name: "Two weeks strong", family: "Consistency", how: "Reach a 14-day streak" },
  { id: "consistency-30", name: "Month locked", family: "Consistency", how: "Reach a 30-day streak" },
  { id: "consistency-100", name: "100 Club", family: "Consistency", how: "Reach a 100-day streak" },
  { id: "consistency-365", name: "Year of 4Core", family: "Consistency", how: "Reach a 365-day streak" },
  // Strength
  { id: "strength-first", name: "First session", family: "Strength", how: "Finish your first logged workout" },
  { id: "strength-10", name: "Ten in the bank", family: "Strength", how: "Finish 10 workouts" },
  { id: "strength-pr", name: "New ceiling", family: "Strength", how: "Set 3 personal records" },
  { id: "strength-volume", name: "Heavy hitter", family: "Strength", how: "Lift 25,000 kg total volume" },
  { id: "muscle-intermediate", name: "Building", family: "Strength", how: "Reach Intermediate on any muscle" },
  { id: "muscle-advanced", name: "Well built", family: "Strength", how: "Reach Advanced on any muscle" },
  { id: "muscle-elite", name: "Elite", family: "Strength", how: "Reach Elite on any muscle" },
  // Fuel
  { id: "fuel-protein-3", name: "Protein rhythm", family: "Fuel", how: "Hit your protein target 3 days" },
  { id: "fuel-protein-7", name: "Protein week", family: "Fuel", how: "Hit your protein target 7 days" },
  { id: "fuel-water-7", name: "Hydrated week", family: "Fuel", how: "Hit your water target 7 days" },
  { id: "fuel-perfect", name: "All 4 closed", family: "Fuel", how: "Close all 4 Cores in one day" },
  // Explorer
  { id: "explorer-wearable", name: "Synced up", family: "Explorer", how: "Connect Apple Health or Strava" },
  { id: "explorer-programmes", name: "Programme switcher", family: "Explorer", how: "Try 2 training programmes" },
  { id: "explorer-all-prog", name: "Full library", family: "Explorer", how: "Try every training programme" },
  { id: "explorer-coach", name: "Coached", family: "Explorer", how: "Act on 3 coach suggestions" },
  // Social
  { id: "social-friend", name: "First friend", family: "Social", how: "Add your first friend" },
  { id: "social-challenge", name: "Challenge winner", family: "Social", how: "Finish a weekly challenge" },
  // Given out by the Monday league reset, in the database. The same four are in its migration.
  { id: "league-winner", name: "League winner", family: "Social", how: "Finish first in your weekly league" },
  { id: "league-promoted", name: "Moving up", family: "Social", how: "Get promoted to a higher league" },
  { id: "league-gold", name: "Gold league", family: "Social", how: "Reach the Gold league" },
  { id: "league-diamond", name: "Diamond league", family: "Social", how: "Reach the Diamond league" },
  { id: "social-crew", name: "Group streak", family: "Social", how: "Reach Gold league or higher" },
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
  { from: 1, title: "Rookie" },
  { from: 4, title: "Regular" },
  { from: 7, title: "Grinder" },
  { from: 10, title: "Contender" },
  { from: 15, title: "Competitor" },
  { from: 20, title: "Athlete" },
  { from: 25, title: "Pro" },
  { from: 35, title: "Elite" },
  { from: 50, title: "Core" },
  { from: 75, title: "Legend" },
] as const;

/** "Levels 4 to 6" for each title, and "Level 75 and up" for the last. */
export function levelTitleRanges(): Array<{ title: string; from: number; to: number | null; label: string }> {
  return LEVEL_TITLES.map((t, i) => {
    const next = LEVEL_TITLES[i + 1];
    const to = next ? next.from - 1 : null;
    return { title: t.title, from: t.from, to, label: to === null ? `Level ${t.from} and up` : `Levels ${t.from} to ${to}` };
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
    return { state, awarded: 0, reason: "Can scans earn points only" };
  }
  // Idempotency by event id
  if (state.xpLedger.some((e) => e.id === event.id)) {
    return { state, awarded: 0, reason: "Duplicate event" };
  }

  const effectiveNow = nowMs + state.dayOffset * 86_400_000;
  const today = dateKeyFrom(nowMs, state.dayOffset, state.timeZone);
  const eventDate = event.date ?? today;

  // Logs dated more than 24 hours ago earn no XP
  if (event.type !== "demo_grant" && event.type !== "streak_milestone") {
    if (typeof event.timestamp === "number" && effectiveNow - event.timestamp > 86_400_000) {
      return { state, awarded: 0, reason: "Logged more than 24 hours ago" };
    }
    const eventMs = dayStart(addDays(eventDate, 1), state.timeZone) - 1000;
    if (Number.isFinite(eventMs) && effectiveNow - eventMs > 86_400_000) {
      return { state, awarded: 0, reason: "Logged more than 24 hours ago" };
    }
  }

  // Rest day XP only for planned rest days
  if (event.type === "rest_day_logged" && event.isPlannedRestDay === false) {
    return { state, awarded: 0, reason: "Planned rest days only" };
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
    label = event.label ?? (event.type === "streak_milestone" ? "Streak milestone" : event.type === "muscle_level_up" ? "New muscle level" : "Demo XP");
  } else {
    const rule = rules.xp[event.type];
    // A workout finished early earns its share of the full award (amount), never more.
    baseXp = event.type === "workout_finished" && event.amount !== undefined ? Math.max(0, Math.min(rule.xp, Math.round(event.amount))) : rule.xp;
    everyday = rule.everyday;
    label = event.label ?? rule.label;

    if (rule.scope === "day") {
      const count = state.xpLedger.filter((e) => e.type === event.type && e.date === eventDate).length;
      if (count >= rule.limit) return { state, awarded: 0, reason: "Daily action limit reached" };
    } else if (rule.scope === "workout") {
      const wid = event.workoutId ?? eventDate;
      const count = state.xpLedger.filter((e) => e.type === event.type && (e.workoutId ?? e.date) === wid).length;
      if (count >= rule.limit) return { state, awarded: 0, reason: "Workout PR limit reached" };
    } else if (rule.scope === "week") {
      const count = state.xpLedger.filter((e) => e.type === event.type && e.weekKey === weekKey).length;
      if (count >= rule.limit) return { state, awarded: 0, reason: "Weekly limit reached" };
    } else if (rule.scope === "month") {
      const count = state.xpLedger.filter((e) => e.type === event.type && e.monthKey === monthKey).length;
      if (count >= rule.limit) return { state, awarded: 0, reason: "Monthly limit reached" };
    }
  }

  let granted = baseXp;
  if (everyday) {
    const everydayToday = state.xpLedger
      .filter((e) => e.everyday && e.date === eventDate)
      .reduce((sum, e) => sum + e.xp, 0);
    const room = Math.max(0, rules.dailyCap - everydayToday);
    granted = Math.min(baseXp, room);
    if (granted <= 0) return { state, awarded: 0, reason: `Daily ${rules.dailyCap} XP everyday cap reached` };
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
  if (!next.repairOffer) return { ok: false, state: next, reason: "The 24-hour repair window has ended" };
  if (closedCores < 2) return { ok: false, state: next, reason: "Close 2 Cores today to repair your streak" };
  const today = dateKeyFrom(nowMs, next.dayOffset, next.timeZone);
  const days = next.repairOffer.previousStreak + (next.streakCalendar[today] === "secured" || next.streakCalendar[today] === "perfect" ? 1 : 0);
  return { ok: true, state: { ...next, streakDays: days, bestStreak: Math.max(next.bestStreak, days), milestoneDays: days, streakCalendar: { ...next.streakCalendar, [next.repairOffer.missedDate]: "frozen" }, repairOffer: null } };
}

export function buyFreeze(state: GameState): { ok: boolean; state: GameState; reason?: string } {
  if (state.freezes >= MAX_FREEZES) return { ok: false, state, reason: "You already hold 2 freezes" };
  if (state.xp < FREEZE_COST_XP) return { ok: false, state, reason: "Earn 200 XP to buy a freeze" };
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
    title: "Log breakfast",
    detail: input.hasBreakfast ? "Logged today" : "Start your food log",
    done: input.hasBreakfast,
    route: "/intake",
    action: "food",
  });

  quests.push({
    id: "dq-lunch",
    title: "Log lunch",
    detail: input.hasLunch ? "Logged today" : "Add your midday meal",
    done: input.hasLunch,
    route: "/intake",
    action: "food",
  });

  if (input.isTrainingDay) {
    quests.push({
      id: "dq-session",
      title: `Finish ${input.nextSessionTitle}`,
      detail: input.workoutLoggedToday ? "Session done" : "Log today’s session",
      done: input.workoutLoggedToday,
      route: "/train",
      action: "workout",
    });
  } else if (input.protein < input.proteinTarget) {
    quests.push({
      id: "dq-protein",
      title: `Hit ${Math.round(input.proteinTarget)} g protein`,
      detail: `${Math.round(input.protein)} of ${Math.round(input.proteinTarget)} g`,
      done: input.protein >= input.proteinTarget,
      route: "/intake",
      action: "food",
    });
  } else {
    quests.push({
      id: "dq-water",
      title: `Drink ${(input.waterTargetMl / 1000).toFixed(1)}L water`,
      detail: `${(input.waterMl / 1000).toFixed(1)} of ${(input.waterTargetMl / 1000).toFixed(1)} L`,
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
      title: `Train ${trainTarget} times`,
      progress: Math.min(trainTarget, input.sessionsThisWeek),
      target: trainTarget,
      done: input.sessionsThisWeek >= trainTarget,
    },
    {
      id: "wq-protein",
      title: "Hit protein 5 days",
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
    { id: "user-self", name: `${userName.split(" ")[0] ?? "You"} (You)`, initials, weeklyXp: userWeeklyXp, isUser: true },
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
    { id: `seed-meal-1-${today}`, type: "meal_logged", xp: 10, everyday: true, date: today, weekKey, monthKey, label: "Breakfast logged", at: nowMs - 6 * 3_600_000 },
    { id: `seed-meal-2-${today}`, type: "meal_logged", xp: 10, everyday: true, date: today, weekKey, monthKey, label: "Lunch logged", at: nowMs - 2 * 3_600_000 },
    { id: `seed-dq-1-${today}`, type: "daily_quest", xp: 20, everyday: false, date: today, weekKey, monthKey, label: "Daily quest: Log lunch", at: nowMs - 2 * 3_600_000 },
    { id: `seed-dq-2-${today}`, type: "daily_quest", xp: 20, everyday: false, date: today, weekKey, monthKey, label: "Daily quest: Morning fuel", at: nowMs - 5 * 3_600_000 },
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
        title: "Silver league 2nd place",
        detail: "20 bonus points banked from last week’s league.",
        earnedAt: dateKeyFrom(nowMs, -3),
        claimed: true,
        redeemed: true,
      },
      {
        id: "wallet-ref-1",
        source: "referral",
        kind: "can",
        title: "Friend invite bonus can",
        detail: "Earned when Callum joined from your invite. Redeem for one can.",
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
    leagueMembers: seedGoldLeague("Jake Morgan", userWeeklyXp),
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
      { id: "fr-1", name: "Callum Reid", initials: "CR", streak: 19, level: 11, activeToday: true },
      { id: "fr-2", name: "Priya Shah", initials: "PS", streak: 34, level: 15, activeToday: true },
      { id: "fr-3", name: "Theo Brooks", initials: "TB", streak: 9, level: 8, activeToday: false },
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
  return `Next leader picked at 09:00 ${day}`;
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
    ? "Today is secured. Log again tomorrow to keep it going."
    : days > 0
      ? "Log a meal, hit your water target or finish a workout today to keep it going."
      : "Log a meal, hit your water target or finish a workout today to start one.";
  const last = STREAK_MILESTONES[STREAK_MILESTONES.length - 1]!;
  const milestone = days >= last.days ? null : nextStreakMilestone(days, 0);
  const best = Math.max(input.bestStreak, days);
  return {
    days,
    title: days > 0 ? `${days} ${dayWord(days)} in a row` : "No streak yet",
    status,
    securedToday,
    best: `Best: ${best} ${dayWord(best)}`,
    next: milestone
      ? { title: milestone.title, remaining: milestone.remaining, pct: milestone.pct, line: `${milestone.remaining} ${dayWord(milestone.remaining)} to your ${milestone.title}` }
      : null,
    freezes: `${input.freezes} of ${MAX_FREEZES} freezes. A freeze covers one missed day.`,
  };
}
