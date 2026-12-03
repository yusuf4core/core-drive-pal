import type { SessionFeedback, FeedbackRecord } from "./session-feedback";
import { seedWorkoutPosts } from "./feed";
import type { WorkoutPost } from "./feed";
import { DEFAULT_PLAN_PREFS, JAKE_PLAN_PREFS, demoJakePlan, generateTrainingPlan, type PlanPreferences } from "./training-plan";
import type { Programme } from "./programmes";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { ageOf, parseDob, skuById, thresholds, todayKey, nowTime, type Dob } from "./data";
import { canNutrients, emptyNutrients, nutrientsForItem, sumNutrients, ukFoodById, type FoodItem, type Nutrients } from "./foods";
import { ALL_EQUIPMENT, type EquipmentType } from "./exercises";
import {
  ageBandDefaults,
  defaultPendingOnboarding,
  inviteByCode,
  timeForTrainingSlot,
  type PendingOnboarding,
} from "./onboarding";
import { FRESH_PROFILE, JAKE_PROFILE, computeTargets, type DailyTargets, type UserProfile } from "./goals";
import { programmeForGoal, seedJakeWorkouts, type ReadinessMetrics, type WorkoutEntry } from "./programmes";
import {
  canDeliverScheduledPush,
  defaultNotifPrefsForAge,
  seedInitialNotifications,
  tryWebNotification,
  type AppNotification,
  type NotifPrefs,
  type QuietHours,
} from "./notifications";
import type { ActiveWorkoutDraft } from "./workout-session";
import { applyAppearance, type AppearanceMode } from "./theme";
import type { UIMessage } from "ai";
import {
  applyMissedDay,
  applyStreakMilestones,
  awardXp,
  buyFreeze,
  dateKeyFrom,
  freshUserGameState,
  repairStreak,
  resolveSundayLeague,
  secureStreakDay,
  seedJakeGameState,
  type GameState,
  type PrivacySettings,
  type QueuedCelebration,
  type XpEvent,
  groupLeaderWindow, previousLeaderWindow, pickGroupLeader, recordGroupLeaderBadge,
  type GroupLeaderAward,
} from "./game";
import { CAN_FLUID_ML, canFluidMl } from "./cores";
import {
  blockPersonInState,
  canSendGameSocialPush,
  canSendReactionBatch,
  crewStreakQualified,
  createGroup, joinGroup, leaveGroup, seedDemoGroups, groupFromInviteToken,
  type Crew, type CrewMember,
  finishChallengeInState,
  freshSocialState,
  seedJakeSocialState,
  type ChallengeType,
  type ReactionKey,
  type SocialPerson,
  type SocialState,
} from "./social";
import {
  canUseMessaging,
  filterBlockedChats,
  markThreadRead,
  moderateChatMessage,
  seedDemoChats,
  toggleMessageReaction,
  type ChatThread,
} from "./chat";

export type MealType = "breakfast" | "lunch" | "dinner" | "snacks" | "before-training" | "after-training";
export const MEALS: Array<{ id: MealType; label: string }> = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snacks", label: "Snacks" },
  { id: "before-training", label: "Before training" },
  { id: "after-training", label: "After training" },
];

export function normalizeMealType(raw: unknown): MealType {
  if (typeof raw !== "string") return "snacks";
  const key = raw.trim().toLowerCase().replace(/\s+/g, "-");
  if (key === "pre-workout" || key === "preworkout" || key === "before-training") return "before-training";
  if (key === "post-workout" || key === "postworkout" || key === "after-training") return "after-training";
  if (key === "breakfast" || key === "lunch" || key === "dinner" || key === "snacks") return key;
  if (key === "snack") return "snacks";
  return "snacks";
}

export type LogSource = "scan" | "scan · no pts" | "manual" | "barcode" | "search" | "quick-add" | "recipe" | "queued" | "photo";

export type LogEntry = {
  id: string;
  date: string;
  time: string;
  meal: MealType;
  kind: "4core" | "food";
  sku?: string;
  name: string;
  brand?: string;
  servingLabel: string;
  qty: number;
  nutrients: Nutrients;
  source: LogSource;
  pts: number;
};

export type SavedMealItem = {
  kind: "4core" | "food";
  sku?: string;
  name: string;
  brand?: string;
  servingLabel: string;
  qty: number;
  nutrients: Nutrients;
};

export type SavedMeal = {
  id: string;
  name: string;
  meal?: MealType;
  items: SavedMealItem[];
};

export type DaySummary = {
  daysAgo: number;
  kcal: number;
  protein: number;
  caffeine: number;
};

export type DailyBriefing = {
  date: string;
  bullets: string[];
  source: "ai" | "rules";
};

export type WorkoutTweak = {
  kind: "lighter" | "swap";
  title: string;
  detail: string;
  exerciseId?: string | undefined;
  swapTo?: string | undefined;
  date: string;
};

export type ScheduledReminder = {
  id: string;
  time: string;
  title: string;
  body: string;
  route: "/today" | "/intake" | "/train" | "/coach" | "/rewards" | "/offers";
  date: string;
  fired: boolean;
};

export type XpToastState = {
  xp: number;
  label: string;
  count: number;
  updatedAt: number;
};

export type CoachConversation = {
  id: string;
  title: string;
  date: string;
  messages: UIMessage[];
};

type Data = {
  coreHistory?: Record<string, import("./cores").CoreId[]>;
  wrappedSeenMonths?: string[];
  startedDate?: string;
  sessionFeedback?: SessionFeedback[];
  feedbackList?: FeedbackRecord[];
  answeredCheckins?: number[];
  workoutPosts?: WorkoutPost[];
  hiddenFeedIds?: string[];
  reportedFeedIds?: string[];
  appearance: AppearanceMode;
  xp: number;
  streakDays: number;
  streakLastSecuredDate: string | null;
  game: GameState;
  social: SocialState;
  xpToast: XpToastState | null;
  activeCelebration: QueuedCelebration | null;
  sessionCelebrationShown: boolean;
  perfectDaySeenDate: string | null;
  perfectDayXpDate: string | null;
  demoCoresClosedDate: string | null;
  restDaysLogged: string[];
  onboarded: boolean;
  onboardStep: number;
  name: string;
  email: string;
  dob: Dob | null;
  profile: UserProfile;
  profilePersonalised: boolean;
  isTrainingDay: boolean;
  usualTrainingTime: string;
  sessionTimes: Record<string, string>;
  workoutTweaks: Record<string, WorkoutTweak>;
  generatedProgramme?: Programme | null;
  planPreferences?: PlanPreferences;
  programmeId: string;
  programmeWeek: number;
  workoutLog: WorkoutEntry[];
  activeWorkout: ActiveWorkoutDraft | null;
  workoutSound: boolean;
  readiness: ReadinessMetrics;
  coachMessages: UIMessage[];
  coachHistory: CoachConversation[];
  coachFeedback: Record<string, "up" | "down">;
  coachSessionPrefs: { date: string; items: string[] };
  dailyBriefing: DailyBriefing | null;
  scheduledReminders: ScheduledReminder[];
  points: number;
  foundersClaimed: number;
  claimed: number[];
  apps: { apple: boolean; strava: boolean; garmin: boolean };
  chats: ChatThread[];
  messagingEnabled: boolean;
  log: LogEntry[];
  waterMl: Record<string, number>;
  favourites: FoodItem[];
  recents: FoodItem[];
  savedMeals: SavedMeal[];
  weekHistory: DaySummary[];
  scans: number;
  consents: { terms: boolean; health: boolean; location: boolean; marketing: boolean };
  notif: NotifPrefs;
  quietHours: QuietHours;
  notifications: AppNotification[];
  activeBanner: AppNotification | null;
  redeemedOffers: string[];
  promoPushTimestamps: number[];
  firedScheduledDates: Record<string, string>;
  dismissedTips: string[];
  tabState: Record<string, { scrollY: number; segment?: string }>;
  equipmentOwned: EquipmentType[];
  planSwaps: Record<string, string>;
  advancedStats: boolean;
  offline: boolean;
  pendingOnboarding: PendingOnboarding;
  gettingStartedDismissed: boolean;
  joinedInviteSquad: string | null;
  weeklyRecapSeenWeek: string | null;
  morningDigestSentDate: string | null;
};

function foodEntry(
  id: string,
  date: string,
  time: string,
  meal: MealType,
  foodId: string,
  qty = 1,
): LogEntry {
  const f = ukFoodById(foodId)!;
  return {
    id,
    date,
    time,
    meal,
    kind: "food",
    name: f.name,
    ...(f.brand ? { brand: f.brand } : {}),
    servingLabel: f.servingLabel,
    qty,
    nutrients: nutrientsForItem(f, "serving", qty),
    source: "search",
    pts: 0,
  };
}

function defaultSavedMeals(): SavedMeal[] {
  const toItems = (ids: string[]): SavedMealItem[] =>
    ids
      .map((id) => ukFoodById(id))
      .filter((f): f is FoodItem => Boolean(f))
      .map((f) => ({
        kind: "food" as const,
        name: f.name,
        ...(f.brand ? { brand: f.brand } : {}),
        servingLabel: f.servingLabel,
        qty: 1,
        nutrients: nutrientsForItem(f, "serving", 1),
      }));
  return [
    { id: "meal-usual-breakfast", name: "Usual breakfast", meal: "breakfast", items: toItems(["uk-porridge-oats", "uk-whey-isolate", "uk-banana"]) },
    { id: "meal-usual-lunch", name: "Usual lunch", meal: "lunch", items: toItems(["uk-chicken-rice-bowl"]) },
    { id: "meal-usual-snack", name: "Usual snack", meal: "snacks", items: toItems(["uk-greek-yogurt", "uk-banana"]) },
  ];
}

function normalizeCanLabel(label: string): string {
  return label.replace(/500\s*ml/i, "330 ml").replace(/250\s*ml/i, "165 ml");
}

function defaultFavourites(): FoodItem[] {
  return ["uk-chicken-breast", "uk-porridge-oats", "uk-greek-yogurt", "uk-whey-isolate"]
    .map((id) => ukFoodById(id))
    .filter((f): f is FoodItem => Boolean(f));
}

export const DEFAULT_WEEK_HISTORY: DaySummary[] = [
  { daysAgo: 6, kcal: 3080, protein: 174, caffeine: 180 },
  { daysAgo: 5, kcal: 3210, protein: 182, caffeine: 360 },
  { daysAgo: 4, kcal: 2790, protein: 162, caffeine: 0 },
  { daysAgo: 3, kcal: 3140, protein: 178, caffeine: 180 },
  { daysAgo: 2, kcal: 3050, protein: 170, caffeine: 180 },
  { daysAgo: 1, kcal: 2840, protein: 166, caffeine: 0 },
];

function dateKeyOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

const SEED_LOG_IDS = new Set(["seed-oats", "seed-whey", "seed-banana", "seed", "seed-lunch", "seed-yogurt"]);
const SEED_WORKOUT_PREFIXES = ["w1-", "w2-", "w3-", "history-12w-"];

/**
 * Keeps Jake's seeded demo meals, water and recent workouts aligned with the current calendar date
 * when a persisted demo session is reopened on a later day. Never overwrites user-logged today data.
 */
export function refreshSeededDemoForToday<T extends Pick<Data, "log" | "waterMl" | "workoutLog" | "notifications" | "email">>(
  data: T,
  today = todayKey(),
): T {
  let changed = false;
  let log = data.log;
  let waterMl = data.waterMl;
  let workoutLog = data.workoutLog;
  let notifications = data.notifications;

  const hasTodayLog = log.some((entry) => entry.date === today);
  const hasStaleSeededLog = log.some((entry) => SEED_LOG_IDS.has(entry.id) && entry.date !== today);
  if (!hasTodayLog && hasStaleSeededLog) {
    log = log.map((entry) => (SEED_LOG_IDS.has(entry.id) ? { ...entry, date: today } : entry));
    changed = true;
  }

  const todayWater = waterMl[today];
  const olderWaterKeys = Object.keys(waterMl).filter((k) => k !== today && (waterMl[k] ?? 0) > 0);
  if ((todayWater === undefined || todayWater === 0) && olderWaterKeys.length > 0 && hasStaleSeededLog) {
    waterMl = { ...waterMl, [today]: 1250 };
    changed = true;
  }

  // Keep seeded meal slots and 330 ml can labels normalized
  const normalizedLog = log.map((entry) => {
    const meal = normalizeMealType(entry.meal);
    const servingLabel = entry.kind === "4core" ? normalizeCanLabel(entry.servingLabel) : entry.servingLabel;
    if (meal !== entry.meal || servingLabel !== entry.servingLabel) {
      changed = true;
      return { ...entry, meal, servingLabel };
    }
    return entry;
  });
  log = normalizedLog;

  // If seeded Week 3 workouts exist for today or a future weekday, reseed relative to local today
  const todayDate = new Date(`${today}T12:00:00`);
  const seededWeek3Ids = new Set(seedJakeWorkouts(todayDate).filter((w) => w.week === 3).map((w) => w.id));
  const hasInvalidSeededWeek3 = workoutLog.some(
    (w) =>
      w.id.startsWith("w3-") && (!seededWeek3Ids.has(w.id) || w.date >= today),
  );
  if (hasInvalidSeededWeek3) {
    const userWorkouts = workoutLog.filter((w) => !SEED_WORKOUT_PREFIXES.some((p) => w.id.startsWith(p)));
    workoutLog = [...seedJakeWorkouts(), ...userWorkouts];
    changed = true;
  }

  // Deduplicate repeated scheduled notifications from earlier versions so the bell doesn't stay stuck at 9+
  const seenKeys = new Set<string>();
  const dedupedNotifs: AppNotification[] = [];
  for (const n of notifications) {
    const day = (n.createdAt ?? "").slice(0, 10);
    const key = `${n.type}:${day}`;
    if (seenKeys.has(key)) {
      changed = true;
      continue;
    }
    seenKeys.add(key);
    dedupedNotifs.push(n);
  }
  if (dedupedNotifs.length !== notifications.length) {
    notifications = dedupedNotifs;
  }

  return changed ? { ...data, log, waterMl, workoutLog, notifications } : data;
}

export const initialData = (): Data => {
  const today = todayKey();
  const citrus = skuById("citrus-high");
  const social = seedJakeSocialState();
  const game = seedLeaderDemo(seedJakeGameState(), social);
  return {
    workoutPosts: seedWorkoutPosts(),
    hiddenFeedIds: [],
    reportedFeedIds: [],
    appearance: "system",
    xp: game.xp,
    streakDays: game.streakDays,
    streakLastSecuredDate: game.streakLastSecuredDate,
    game,
    social,
    xpToast: null,
    activeCelebration: null,
    sessionCelebrationShown: false,
    perfectDaySeenDate: null,
    perfectDayXpDate: null,
    demoCoresClosedDate: null,
    restDaysLogged: [],
    onboarded: false,
    onboardStep: 0,
    name: "Jake Morgan",
    email: "jake.morgan@icloud.com",
    dob: null,
    profile: { ...JAKE_PROFILE },
    profilePersonalised: false,
    isTrainingDay: true,
    usualTrainingTime: "18:00",
    sessionTimes: {},
    workoutTweaks: {},
    generatedProgramme: demoJakePlan(),
    planPreferences: { ...JAKE_PLAN_PREFS },
    programmeId: "tailored-upper-lower",
    programmeWeek: 3,
    workoutLog: seedJakeWorkouts(),
    readiness: { sleepHours: 7.6, restingHr: 52, hrvMs: 68, lastLoad: "high" },
    coachMessages: [],
    coachFeedback: {},
    coachSessionPrefs: { date: today, items: [] },
    dailyBriefing: null,
    scheduledReminders: [],
    startedDate: "2026-11-03", sessionFeedback: [], feedbackList: [], answeredCheckins: [], coreHistory: {}, wrappedSeenMonths: [],
    points: 260,
    foundersClaimed: 212,
    claimed: [],
    apps: { apple: true, strava: false, garmin: false },
    chats: [...seedDemoChats().filter((t) => t.kind !== "group"), ...social.crews.map((g) => ({ ...groupChat(g), messages: seedDemoChats().find((t) => t.id === groupChatId(g.id))?.messages ?? [] }))],
    messagingEnabled: true,
    log: [
      foodEntry("seed-oats", today, "06:40", "breakfast", "uk-porridge-oats", 1),
      foodEntry("seed-whey", today, "06:40", "breakfast", "uk-whey-isolate", 1),
      foodEntry("seed-banana", today, "06:40", "breakfast", "uk-banana", 1),
      {
        id: "seed",
        date: today,
        time: "07:10",
        meal: "before-training",
        kind: "4core",
        sku: "citrus-high",
        name: citrus.name,
        brand: "4Core",
        servingLabel: "1 can (330 ml)",
        qty: 1,
        nutrients: canNutrients("citrus-high", 1),
        source: "scan",
        pts: 10,
      },
      foodEntry("seed-lunch", today, "12:45", "lunch", "uk-chicken-rice-bowl", 1),
      foodEntry("seed-yogurt", today, "15:30", "snacks", "uk-greek-yogurt", 1),
    ],
    waterMl: { [today]: 1250 },
    favourites: defaultFavourites(),
    recents: [],
    savedMeals: defaultSavedMeals(),
    weekHistory: DEFAULT_WEEK_HISTORY,
    scans: 1,
    consents: { terms: true, health: true, location: false, marketing: false },
    notif: defaultNotifPrefsForAge(32),
    quietHours: { enabled: true, start: "22:00", end: "07:00" },
    notifications: seedInitialNotifications(),
    activeBanner: null,
    redeemedOffers: [],
    promoPushTimestamps: [],
    firedScheduledDates: {},
    dismissedTips: [],
    tabState: {},
    equipmentOwned: [...ALL_EQUIPMENT],
    planSwaps: {},
    advancedStats: false,
    offline: false,
    pendingOnboarding: defaultPendingOnboarding(),
    gettingStartedDismissed: true,
    joinedInviteSquad: null,
    activeWorkout: null,
    workoutSound: true,
    coachHistory: [],
    weeklyRecapSeenWeek: null,
    morningDigestSentDate: null,
  };
};

export const freshData = (): Data => {
  const today = todayKey();
  const game = freshUserGameState();
  const social = freshSocialState("@alex");
  return {
    startedDate: today, sessionFeedback: [], feedbackList: [], answeredCheckins: [], coreHistory: {}, wrappedSeenMonths: [],
    workoutPosts: [],
    hiddenFeedIds: [],
    reportedFeedIds: [],
    appearance: "system",
    xp: 0,
    streakDays: 0,
    streakLastSecuredDate: null,
    game,
    social,
    xpToast: null,
    activeCelebration: null,
    sessionCelebrationShown: false,
    perfectDaySeenDate: null,
    perfectDayXpDate: null,
    demoCoresClosedDate: null,
    restDaysLogged: [],
    onboarded: false,
    onboardStep: 0,
    name: "Alex",
    email: "",
    dob: null,
    profile: { ...FRESH_PROFILE },
    profilePersonalised: false,
    isTrainingDay: true,
    usualTrainingTime: "18:30",
    sessionTimes: {},
    workoutTweaks: {},
    programmeId: "build-upper-lower",
    programmeWeek: 1,
    workoutLog: [],
    readiness: { sleepHours: 7.5, restingHr: 60, hrvMs: 60, lastLoad: "moderate" },
    coachMessages: [],
    coachFeedback: {},
    coachSessionPrefs: { date: today, items: [] },
    dailyBriefing: null,
    scheduledReminders: [],
    points: 0,
    foundersClaimed: 212,
    claimed: [],
    apps: { apple: false, strava: false, garmin: false },
    chats: [],
    messagingEnabled: true,
    log: [],
    waterMl: {},
    favourites: [],
    recents: [],
    savedMeals: [],
    weekHistory: [],
    scans: 0,
    consents: { terms: false, health: false, location: false, marketing: false },
    notif: {
      ...defaultNotifPrefsForAge(18),
      training: false,
      sessionReminders: false,
      morningDigest: false,
      streakAtRisk: false,
      offers: false,
      social: false,
      squadActivity: false,
    },
    quietHours: { enabled: true, start: "22:00", end: "07:00" },
    notifications: [],
    activeBanner: null,
    redeemedOffers: [],
    promoPushTimestamps: [],
    firedScheduledDates: {},
    dismissedTips: [],
    tabState: {},
    equipmentOwned: [...ALL_EQUIPMENT],
    planSwaps: {},
    advancedStats: false,
    offline: false,
    pendingOnboarding: defaultPendingOnboarding(),
    gettingStartedDismissed: false,
    joinedInviteSquad: null,
    activeWorkout: null,
    workoutSound: true,
    coachHistory: [],
    weeklyRecapSeenWeek: null,
    morningDigestSentDate: null,
  };
};

export type ScanResult = { pts: number; msg: string; queued?: boolean; unlocked?: number };

type Actions = {
  set: (p: Partial<Data>) => void;
  createUserGroup: (name: string, description: string, iconColour: "purple" | "black" | "grey") => string | null;
  updateUserGroup: (id: string, name: string, description: string) => void;
  addGroupMember: (id: string, personId: string) => { ok: boolean; reason?: string };
  removeGroupMember: (id: string, personId: string) => void;
  leaveUserGroup: (id: string) => void;
  settleGroupLeaders: () => void;
  seeLeaderBadge: (id: string) => void;
  replayLeaderBadge: (id: string) => void;
  setAppearance: (mode: AppearanceMode) => void;
  dispatchXp: (event: XpEvent) => number;
  recordCoachAction: (actionId: string, label?: string) => void;
  claimDailyQuestXp: (questId: string, title: string) => void;
  claimWeeklyQuestXp: (questId: string, title: string) => void;
  inviteDemoFriend: (name?: string) => void;
  buyStreakFreeze: () => { ok: boolean; reason?: string };
  repairMissedStreak: (closedCores: number) => { ok: boolean; reason?: string };
  claimWalletReward: (id: string) => void;
  redeemWalletReward: (id: string) => void;
  acceptFriendRequest: (reqId: string) => void;
  declineFriendRequest: (reqId: string) => void;
  sendFriendRequest: (person: SocialPerson) => void;
  toggleFeedReaction: (feedId: string, reaction: ReactionKey) => void;
  blockPerson: (personId: string) => void;
  reportPerson: (personId: string) => void;
  createChallenge: (input: { type: ChallengeType; friend: SocialPerson; lengthDays: number; target?: number; title?: string }) => string;
  acceptPendingChallenge: (challengeId: string) => void;
  finishChallenge: (challengeId: string) => { won: boolean; xpBonus: number };
  startTrainTogether: (input: { friend: SocialPerson; sessionId: string; sessionTitle: string; mode: "in_person" | "remote" }) => string;
  completeTrainTogether: (id: string) => void;
  joinCrewByCode: (code: string) => { ok: boolean; name?: string; reason?: string };
  demoReceiveFriendRequest: () => void;
  demoFriendPostsPr: () => void;
  demoFinishLiveDuel: () => void;
  demoFriendAcceptsTrainTogether: () => void;
  demoCrewHitsStreakDay: () => void;
  setPrivacy: (patch: Partial<PrivacySettings>) => void;
  dismissIntro: (key: string) => void;
  clearXpToast: () => void;
  dismissCelebration: () => void;
  dismissFreezeNotice: () => void;
  dismissSundayResult: () => void;
  demoAdvanceDay: () => void;
  demoMissDay: () => "frozen" | "broken";
  demoJumpSunday: () => void;
  demoGrantXp: (amount?: number) => void;
  demoReach30DayStreak: () => void;
  resetGameState: () => void;
  securePerfectDay: () => void;
  dismissPerfectDay: () => void;
  closeAllCores: () => void;
  logRestDay: () => void;
  setSessionTime: (dayId: string, time: string) => void;
  applyWorkoutTweak: (dayId: string, tweak: Omit<WorkoutTweak, "date">) => void;
  clearWorkoutTweak: (dayId: string) => void;
  scheduleReminder: (r: Omit<ScheduledReminder, "id" | "date" | "fired">) => void;
  markReminderFired: (id: string) => void;
  addCoachSessionPref: (pref: string) => void;
  removeCoachSessionPref: (pref: string) => void;
  setCoachFeedback: (messageId: string, value: "up" | "down") => void;
  reset: () => void;
  skipToDemo: () => void;
  scan: (skuId: string, rescan?: boolean) => ScanResult;
  logManual: (skuId: string, portion: number, meal?: MealType) => void;
  logFood: (entry: Omit<LogEntry, "id" | "date" | "time" | "pts"> & { time?: string }, recentItem?: FoodItem) => void;
  deleteLog: (id: string) => void;
  restoreLogEntry: (entry: LogEntry) => void;
  addWater: (ml: number) => void;
  toggleFavourite: (item: FoodItem) => void;
  saveMeal: (name: string, items: SavedMealItem[]) => void;
  deleteSavedMeal: (id: string) => void;
  logSavedMeal: (mealId: string, mealSlot: MealType) => void;
  logWorkout: (entry: Omit<WorkoutEntry, "id">) => void;
  sendChatMessage: (chatId: string, text: string) => { ok: boolean; reason?: string; masked?: boolean };
  markChatRead: (chatId: string) => void;
  toggleChatReaction: (chatId: string, messageId: string, reaction: string) => void;
  setMessagingEnabled: (enabled: boolean) => void;
  setProgramme: (programmeId: string, week?: number) => void;
  saveActiveWorkout: (draft: ActiveWorkoutDraft | null) => void;
  setWorkoutSound: (on: boolean) => void;
  setCoachMessages: (messages: UIMessage[]) => void;
  clearCoachMessages: () => void;
  archiveCoachThread: (messages: UIMessage[]) => void;
  markWeeklyRecapSeen: (weekKey: string) => void;
  markMorningDigestSent: (date: string) => void;
  setDailyBriefing: (b: DailyBriefing | null) => void;
  claim: (at: number, founders: boolean) => void;
  redeemOffer: (id: string) => void;
  pushNotification: (
    n: Omit<AppNotification, "id" | "createdAt" | "read">,
    opts?: { force?: boolean },
  ) => { delivered: boolean; reason?: string };
  dismissBanner: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  markScheduledFired: (type: string, date: string) => void;
  dismissTip: (id: string) => void;
  setTabState: (route: string, patch: { scrollY?: number; segment?: string }) => void;
  toggleEquipment: (eq: EquipmentType) => void;
  setPlanSwap: (dayId: string, slotIndex: number, exerciseId: string) => void;
  refreshDemoDate: () => void;
  deleteAllData: () => void;
  updatePendingOnboarding: (patch: Partial<PendingOnboarding>) => void;
  recordOnboardingFirstDrink: () => void;
  commitOnboarding: (args: { provider: "apple" | "google" | "email"; email?: string; firstName?: string }) => { ok: boolean; reason?: string };
  joinInvitedSquad: (inviteCode: string) => { ok: boolean; reason?: string; squadName?: string };
  dismissGettingStarted: () => void;
};

const uid = () => Math.random().toString(36).slice(2, 10);

function mergeXpToast(cur: XpToastState | null, xp: number, label: string, nowMs = Date.now()): XpToastState {
  if (cur && nowMs - cur.updatedAt <= 5000) {
    const count = cur.count + 1;
    return { xp: cur.xp + xp, label: `${count} actions`, count, updatedAt: nowMs };
  }
  return { xp, label, count: 1, updatedAt: nowMs };
}

function enqueueCelebration(
  s: Pick<Data, "activeCelebration" | "sessionCelebrationShown" | "game">,
  cel: QueuedCelebration,
): { activeCelebration: QueuedCelebration | null; sessionCelebrationShown: boolean; game: GameState } {
  if (!s.sessionCelebrationShown && !s.activeCelebration) {
    return { activeCelebration: cel, sessionCelebrationShown: true, game: s.game };
  }
  if (s.game.queuedCelebrations.some((c) => c.id === cel.id)) {
    return { activeCelebration: s.activeCelebration, sessionCelebrationShown: s.sessionCelebrationShown, game: s.game };
  }
  return {
    activeCelebration: s.activeCelebration,
    sessionCelebrationShown: s.sessionCelebrationShown,
    game: { ...s.game, queuedCelebrations: [...s.game.queuedCelebrations, cel].slice(-8) },
  };
}

function gameDateKey(game: GameState): string {
  return dateKeyFrom(Date.now(), game.dayOffset);
}

export function migrateLogEntry(raw: Record<string, unknown>): LogEntry {
  if (raw["nutrients"] && typeof raw["nutrients"] === "object" && raw["kind"]) {
    const entry = raw as unknown as LogEntry;
    const meal = normalizeMealType(entry.meal);
    const servingLabel = entry.kind === "4core" ? normalizeCanLabel(entry.servingLabel) : entry.servingLabel;
    if (meal !== entry.meal || servingLabel !== entry.servingLabel) {
      return { ...entry, meal, servingLabel };
    }
    return entry;
  }
  const skuId = typeof raw["sku"] === "string" ? raw["sku"] : "citrus-high";
  const portion = typeof raw["portion"] === "number" ? raw["portion"] : 1;
  const sku = skuById(skuId);
  return {
    id: typeof raw["id"] === "string" ? raw["id"] : uid(),
    date: typeof raw["date"] === "string" ? raw["date"] : todayKey(),
    time: typeof raw["time"] === "string" ? raw["time"] : "07:10",
    meal: "before-training",
    kind: "4core",
    sku: skuId,
    name: sku.name,
    brand: "4Core",
    servingLabel: portion < 1 ? "Half can (165 ml)" : "1 can (330 ml)",
    qty: portion,
    nutrients: canNutrients(skuId, portion),
    source: (typeof raw["source"] === "string" ? raw["source"] : "scan") as LogSource,
    pts: typeof raw["pts"] === "number" ? raw["pts"] : 0,
  };
}

export function migrateSavedMeal(raw: SavedMeal): SavedMeal {
  const items: SavedMealItem[] = (Array.isArray(raw.items) ? raw.items : []).map((it) => ({
    ...it,
    servingLabel: it.kind === "4core" ? normalizeCanLabel(it.servingLabel) : it.servingLabel,
  }));
  return {
    id: raw.id,
    name: raw.name,
    ...(raw.meal !== undefined ? { meal: normalizeMealType(raw.meal) } : {}),
    items,
  };
}

export const useDemo = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...freshData(),
      set: (p) => set(p),
      createUserGroup: (name, description, iconColour) => {
        const state = get();
        if (isUnder16(state.dob) || !name.trim()) return null;
        const id = `group-${uid()}`;
        const group = createGroup({ id, name, description, iconColour }, selfGroupMember(state), Date.now());
        set({ social: { ...state.social, crews: [...state.social.crews, group] }, chats: [...state.chats, groupChat(group)] });
        return id;
      },
      updateUserGroup: (id, name, description) => {
        const state = get();
        const group = state.social.crews.find((g) => g.id === id);
        if (!group || group.ownerId !== "self" || !name.trim() || isUnder16(state.dob)) return;
        set({ social: { ...state.social, crews: state.social.crews.map((g) => g.id === id ? { ...g, name: name.trim().slice(0,40), description: description.trim().slice(0,120) } : g) }, chats: state.chats.map((t) => t.id === groupChatId(id) ? { ...t, title: name.trim().slice(0,40) } : t) });
      },
      addGroupMember: (id, personId) => {
        const state = get();
        const group = state.social.crews.find((g) => g.id === id);
        if (!group || isUnder16(state.dob) || !group.members.some((m) => m.id === "self")) return { ok: false, reason: "Group not available" };
        const friend = state.social.friends.find((f) => f.id === personId && !state.social.blockedIds.includes(f.id));
        if (!friend) return { ok: false, reason: "Friend not found" };
        const result = joinGroup(group, { id: friend.id, name: friend.name, initials: friend.initials, weeklyXp: friend.weeklyXp, activeToday: friend.activeToday }, Date.now());
        if (!result.ok) return { ok: false, reason: result.reason ?? "Could not join" };
        set({ social: { ...state.social, crews: state.social.crews.map((g) => g.id === id ? result.group : g) }, chats: state.chats.map((t) => t.id === groupChatId(id) ? { ...t, participantIds: result.group.members.map((m) => m.id) } : t) });
        return { ok: true };
      },
      removeGroupMember: (id, personId) => {
        const state = get();
        const group = state.social.crews.find((g) => g.id === id);
        if (!group || group.ownerId !== "self" || personId === "self" || isUnder16(state.dob)) return;
        const next = leaveGroup(group, personId);
        if (next) set({ social: { ...state.social, crews: state.social.crews.map((g) => g.id === id ? next : g) }, chats: state.chats.map((t) => t.id === groupChatId(id) ? { ...t, participantIds: next.members.map((m) => m.id) } : t) });
      },
      leaveUserGroup: (id) => {
        const state = get();
        const group = state.social.crews.find((g) => g.id === id);
        if (!group) return;
        const next = leaveGroup(group, "self");
        set({ social: { ...state.social, crews: next ? state.social.crews.map((g) => g.id === id ? next : g) : state.social.crews.filter((g) => g.id !== id) }, chats: state.chats.filter((t) => t.id !== groupChatId(id)) });
      },
      settleGroupLeaders: () => {
        const state = get();
        if (isUnder16(state.dob)) return;
        const now = Date.now();
        let game = state.game;
        let changed = false;
        const crews = state.social.crews.map((group) => {
          const known = new Set((group.xpEvents ?? []).map((e) => e.id));
          const joined = group.members.find((m) => m.id === "self");
          const added = joined ? game.xpLedger.filter((e) => e.at >= (joined.joinedAt ?? now) && !known.has(e.id)).map((e) => ({ memberId: "self", xp: e.xp, at: e.at, id: e.id })) : [];
          let next: Crew = added.length > 0 ? { ...group, xpEvents: [...(group.xpEvents ?? []), ...added] } : group;
          if (added.length > 0) changed = true;
          let end = group.lastLeaderEnd ?? groupLeaderWindow(now).start;
          while (end < groupLeaderWindow(now).start) {
            const window = groupLeaderWindow(end);
            const winner = pickGroupLeader(group.members, next.xpEvents ?? [], window);
            const person = group.members.find((m) => m.id === winner?.memberId);
            const award: GroupLeaderAward | undefined = winner && person ? { ...window, id: `leader-${group.id}-${window.end}`, groupId: group.id, groupName: group.name, memberId: person.id, name: person.name.replace(" (You)", "").split(" ")[0] ?? person.name, xp: winner.xp, seen: false, inviteCode: "jake" } : undefined;
            if (award?.memberId === "self") game = recordGroupLeaderBadge(game, award);
            const { leader: _old, ...withoutLeader } = next;
            next = { ...withoutLeader, ...(award ? { leader: award } : {}), lastLeaderEnd: window.end };
            end = window.end;
            changed = true;
          }
          return next;
        });
        if (!changed && game === state.game) return;
        set({ social: { ...state.social, crews }, game, xp: game.xp });
      },
      seeLeaderBadge: (id) => set((state) => ({ game: { ...state.game, leaderBadges: (state.game.leaderBadges ?? []).map((b) => b.id === id ? { ...b, seen: true } : b) } })),
      replayLeaderBadge: (id) => set((state) => ({ game: { ...state.game, leaderBadges: (state.game.leaderBadges ?? []).map((b) => b.id === id ? { ...b, seen: false } : b) } })),
      setAppearance: (appearance) => {
        applyAppearance(appearance);
        set({ appearance });
      },
      dispatchXp: (event) => {
        let awarded = 0;
        set((s) => {
          const res = awardXp(s.game, event);
          awarded = res.awarded;
          if (res.awarded <= 0) return s;
          let nextGame = res.state;
          const toastNext = mergeXpToast(s.xpToast, res.awarded, event.label ?? res.state.xpLedger[0]?.label ?? "XP earned");
          let celState = { activeCelebration: s.activeCelebration, sessionCelebrationShown: s.sessionCelebrationShown, game: nextGame };
          if (res.leveledUp) {
            celState = enqueueCelebration(celState, {
              id: `lvl-${res.leveledUp.to}`,
              kind: "level_up",
              level: res.leveledUp.to,
              title: res.leveledUp.title,
              titleChanged: res.leveledUp.titleChanged,
            });
          }
          return {
            game: celState.game,
            xp: celState.game.xp,
            xpToast: toastNext,
            activeCelebration: celState.activeCelebration,
            sessionCelebrationShown: celState.sessionCelebrationShown,
          };
        });
        return awarded;
      },
      recordCoachAction: (actionId, label = "Coach suggestion used") => {
        const s = get();
        const today = gameDateKey(s.game);
        get().dispatchXp({ id: `coach-${actionId}-${today}`, type: "coach_action", label, date: today });
        set((cur) => {
          const count = cur.game.xpLedger.filter((e) => e.type === "coach_action").length;
          if (count >= 3 && !cur.game.badges.includes("explorer-coach")) {
            return { game: { ...cur.game, badges: [...cur.game.badges, "explorer-coach"] } };
          }
          return cur;
        });
      },
      claimDailyQuestXp: (questId, title) => {
        const s = get();
        const today = gameDateKey(s.game);
        get().dispatchXp({ id: `dq-${questId}-${today}`, type: "daily_quest", label: `Quest: ${title}`, date: today });
      },
      claimWeeklyQuestXp: (questId, title) => {
        const s = get();
        const today = gameDateKey(s.game);
        get().dispatchXp({ id: `wq-${questId}-${today.slice(0, 7)}`, type: "weekly_quest", label: `Weekly: ${title}`, date: today });
        set((cur) =>
          cur.game.badges.includes("social-challenge")
            ? cur
            : { game: { ...cur.game, badges: [...cur.game.badges, "social-challenge"] } },
        );
      },
      inviteDemoFriend: (name) => {
        const pool = ["Hannah Patel", "Owen Davies", "Nadia Khan", "Rory Campbell", "Maya Lin"];
        const s = get();
        const pick = name ?? pool[s.game.friends.length % pool.length] ?? "Sam Taylor";
        const initials = pick.split(" ").map((p) => p[0] ?? "").join("").slice(0, 2).toUpperCase();
        const id = `fr-${uid()}`;
        set((cur) => ({
          game: {
            ...cur.game,
            friends: [{ id, name: pick, initials, streak: 1, level: 2, activeToday: true }, ...cur.game.friends],
            badges: cur.game.badges.includes("social-friend") ? cur.game.badges : [...cur.game.badges, "social-friend"],
          },
        }));
        const today = gameDateKey(get().game);
        get().dispatchXp({ id: `friend-${id}`, type: "friend_joined", label: `${pick.split(" ")[0]} joined`, date: today });
      },
      buyStreakFreeze: () => {
        const s = get();
        const res = buyFreeze(s.game);
        if (!res.ok) return { ok: false, ...(res.reason ? { reason: res.reason } : {}) };
        set({ game: res.state, xp: res.state.xp });
        return { ok: true };
      },
      repairMissedStreak: (closedCores) => {
        const s = get();
        const res = repairStreak(s.game, closedCores);
        if (!res.ok) return { ok: false, ...(res.reason ? { reason: res.reason } : {}) };
        set({
          game: res.state,
          xp: res.state.xp,
          streakDays: res.state.streakDays,
          streakLastSecuredDate: res.state.streakLastSecuredDate,
        });
        return { ok: true };
      },
      claimWalletReward: (id) =>
        set((s) => ({
          game: {
            ...s.game,
            walletRewards: s.game.walletRewards.map((r) => (r.id === id ? { ...r, claimed: true } : r)),
          },
        })),
      redeemWalletReward: (id) =>
        set((s) => ({
          game: {
            ...s.game,
            walletRewards: s.game.walletRewards.map((r) => (r.id === id ? { ...r, claimed: true, redeemed: true } : r)),
          },
        })),
      acceptFriendRequest: (reqId) =>
        set((s) => {
          const req = s.social.requests.find((r) => r.id === reqId);
          if (!req) return s;
          const exists = s.social.friends.some((f) => f.id === req.person.id);
          const nextBadges = s.game.badges.includes("social-friend") ? s.game.badges : [...s.game.badges, "social-friend"];
          return {
            game: { ...s.game, badges: nextBadges },
            social: {
              ...s.social,
              requests: s.social.requests.filter((r) => r.id !== reqId),
              friends: exists ? s.social.friends : [req.person, ...s.social.friends],
            },
          };
        }),
      declineFriendRequest: (reqId) =>
        set((s) => ({
          social: {
            ...s.social,
            requests: s.social.requests.filter((r) => r.id !== reqId),
          },
        })),
      sendFriendRequest: (person) =>
        set((s) => {
          if (s.social.friends.some((f) => f.id === person.id) || s.social.requests.some((r) => r.person.id === person.id)) {
            return s;
          }
          return {
            social: {
              ...s.social,
              requests: [
                { id: `req-${uid()}`, direction: "outgoing", person, createdAt: new Date().toISOString() },
                ...s.social.requests,
              ],
            },
          };
        }),
      toggleFeedReaction: (feedId, reaction) =>
        set((s) => ({
          social: {
            ...s.social,
            feed: s.social.feed.map((item) => {
              if (item.id !== feedId) return item;
              const active = item.userReactions.includes(reaction);
              return {
                ...item,
                userReactions: active ? item.userReactions.filter((r) => r !== reaction) : [...item.userReactions, reaction],
                reactions: {
                  ...item.reactions,
                  [reaction]: Math.max(0, item.reactions[reaction] + (active ? -1 : 1)),
                },
              };
            }),
          },
        })),
      blockPerson: (personId) =>
        set((s) => ({
          social: blockPersonInState(s.social, personId),
          chats: filterBlockedChats(s.chats, [...s.social.blockedIds, personId]),
        })),
      reportPerson: (personId) =>
        set((s) => ({
          social: {
            ...s.social,
            reportedIds: s.social.reportedIds.includes(personId) ? s.social.reportedIds : [...s.social.reportedIds, personId],
          },
        })),
      createChallenge: ({ type, friend, lengthDays, target, title }) => {
        const id = `ch-${uid()}`;
        const start = todayKey();
        const endDt = new Date(Date.now() + lengthDays * 86_400_000).toISOString().slice(0, 10);
        const unit = type === "duel" ? "XP" : type === "goal" ? "sessions" : "days";
        const label =
          title ??
          (type === "duel"
            ? `1v1 XP duel with ${friend.name.split(" ")[0]}`
            : type === "goal"
              ? `${target ?? 20} sessions with ${friend.name.split(" ")[0]}`
              : `${lengthDays}-day streak with ${friend.name.split(" ")[0]}`);
        set((s) => ({
          social: {
            ...s.social,
            challenges: [
              {
                id,
                type,
                title: label,
                opponentIds: [friend.id],
                opponentNames: [friend.name],
                lengthDays,
                status: "pending",
                startDate: start,
                endDate: endDt,
                myProgress: type === "duel" ? 120 : 1,
                opponentProgress: type === "duel" ? 95 : 1,
                ...(target ? { target } : {}),
                unit,
              },
              ...s.social.challenges,
            ],
          },
        }));
        return id;
      },
      acceptPendingChallenge: (challengeId) =>
        set((s) => ({
          social: {
            ...s.social,
            challenges: s.social.challenges.map((c) => (c.id === challengeId && c.status === "pending" ? { ...c, status: "live" } : c)),
          },
        })),
      finishChallenge: (challengeId) => {
        const s = get();
        const res = finishChallengeInState(s.social, challengeId);
        if (!res.finished) return { won: false, xpBonus: 0 };
        set({ social: res.state });
        const gDate = gameDateKey(get().game);
        get().dispatchXp({
          id: `ch-fin-${challengeId}`,
          type: res.won ? "challenge_win" : "challenge_finish",
          label: res.won ? "Challenge winner" : "Challenge finished",
          date: gDate,
        });
        if (res.won) {
          set((cur) => ({
            game: cur.game.badges.includes("social-challenge")
              ? cur.game
              : { ...cur.game, badges: [...cur.game.badges, "social-challenge"] },
          }));
        }
        return { won: res.won, xpBonus: res.xpBonus };
      },
      startTrainTogether: ({ friend, sessionId, sessionTitle, mode }) => {
        const id = `tt-${uid()}`;
        set((s) => ({
          social: {
            ...s.social,
            trainTogether: [
              {
                id,
                friendId: friend.id,
                friendName: friend.name,
                sessionId,
                sessionTitle,
                mode,
                status: "active",
                userDone: false,
                friendDone: false,
                createdAt: new Date().toISOString(),
              },
              ...s.social.trainTogether,
            ],
          },
        }));
        return id;
      },
      completeTrainTogether: (id) => {
        const s = get();
        const item = s.social.trainTogether.find((t) => t.id === id);
        if (!item || item.status === "completed") return;
        const initials = s.name.split(" ").map((p) => p[0] ?? "").join("").slice(0, 2).toUpperCase() || "JM";
        const sharedCard = {
          id: `feed-tt-${id}`,
          authorId: "self",
          authorName: s.name,
          authorInitials: initials,
          kind: "train_together" as const,
          headline: `Trained ${item.sessionTitle} with ${item.friendName.split(" ")[0]}`,
          detail: `${item.mode === "in_person" ? "In person" : "Remotely"} · Both finished (+20 XP)`,
          createdAt: new Date().toISOString(),
          reactions: { highFive: 1, fire: 1, flex: 0 },
          userReactions: [] as ReactionKey[],
        };
        set((cur) => ({
          social: {
            ...cur.social,
            trainTogether: cur.social.trainTogether.map((t) =>
              t.id === id ? { ...t, status: "completed", userDone: true, friendDone: true } : t,
            ),
            feed: [sharedCard, ...cur.social.feed],
          },
        }));
        const gDate = gameDateKey(get().game);
        get().dispatchXp({ id: `tt-xp-${id}`, type: "train_together", label: "Trained together", date: gDate });
      },
      joinCrewByCode: (code) => {
        const state = get();
        if (isUnder16(state.dob)) return { ok: false, reason: "Groups unlock at 16" };
        const clean = code.trim().toLowerCase();
        const snapshot = groupFromInviteToken(code);
        const group = state.social.crews.find((g) => g.inviteCode.toLowerCase() === clean || g.id === snapshot?.id) ?? seedDemoGroups().find((g) => g.inviteCode.toLowerCase() === clean || (clean === "jake" && g.id === "crew-leg-day-legends")) ?? groupFromInviteToken(code);
        if (!group) return { ok: false, reason: "Invite not found" };
        const exists = state.social.crews.some((g) => g.id === group.id);
        const members = exists ? group.members : group.members.filter((m) => m.id !== "self");
        const ownerId = members.some((m) => m.id === group.ownerId) ? group.ownerId ?? "fr-sam" : members[0]?.id ?? "fr-sam";
        const invitedGroup = { ...group, members, ownerId };
        const result = joinGroup(invitedGroup, selfGroupMember(state), Date.now());
        if (!result.ok) return { ok: false, reason: result.reason ?? "Could not join" };
        const inv = inviteByCode(code);
        const inviter = inv ? { id: inv.inviterId, name: inv.inviterName, handle: `@${inv.inviterName.toLowerCase().replace(/[^a-z0-9]/g, "")}`, initials: inv.inviterInitials, level: 12, title: "Contender", streak: inv.inviterStreak, weeklyXp: 820, badges: [], recentWorkouts: [], recentPrs: [], mutualCrews: [group.name], activeToday: true, privacy: state.game.privacy } : undefined;
        const friends = inviter && !state.social.friends.some((f) => f.id === inviter.id) ? [...state.social.friends, inviter] : state.social.friends;
        set({ social: { ...state.social, friends, crews: exists ? state.social.crews.map((g) => g.id === group.id ? result.group : g) : [...state.social.crews, result.group] }, chats: [...state.chats.filter((t) => t.id !== groupChatId(group.id)), groupChat(result.group)] });
        return { ok: true, name: group.name };
      },
      demoReceiveFriendRequest: () => {
        const person: SocialPerson = {
          id: `fr-demo-${uid()}`,
          name: "Freya Ward",
          handle: "@freyaw",
          initials: "FW",
          level: 11,
          title: "Contender",
          streak: 17,
          weeklyXp: 710,
          badges: ["consistency-7", "strength-first"],
          recentWorkouts: ["Upper A · 44 min"],
          recentPrs: ["Back Squat 95 kg x 5"],
          mutualCrews: ["Cambridge Lifters"],
          activeToday: true,
          privacy: { visibility: "friends", leagues: true, shareWorkouts: true, sharePrs: true, shareStreak: true, shareLevel: true },
        };
        set((s) => ({
          social: {
            ...s.social,
            requests: [{ id: `req-${uid()}`, direction: "incoming", person, createdAt: new Date().toISOString() }, ...s.social.requests],
          },
        }));
        get().pushNotification(
          { type: "friend-request", category: "social", title: "New friend request", body: `${person.name} wants to join your 4Core squad.`, route: "/squad" },
          { force: true },
        );
      },
      demoFriendPostsPr: () => {
        const s = get();
        const friend = s.social.friends[0];
        if (!friend) return;
        const item = {
          id: `feed-pr-${uid()}`,
          authorId: friend.id,
          authorName: friend.name,
          authorInitials: friend.initials,
          kind: "pr" as const,
          headline: "Set a new Bench Press PR",
          detail: "97.5 kg x 5 · Upper B",
          createdAt: new Date().toISOString(),
          reactions: { highFive: 1, fire: 2, flex: 1 },
          userReactions: [] as ReactionKey[],
        };
        set((cur) => ({ social: { ...cur.social, feed: [item, ...cur.social.feed] } }));
      },
      demoFinishLiveDuel: () => {
        const live = get().social.challenges.find((c) => c.status === "live");
        if (!live) return;
        const res = get().finishChallenge(live.id);
        get().pushNotification(
          {
            type: "challenge-result",
            category: "social",
            title: "Challenge finished",
            body: res.won ? `You won ${live.title}. +50 XP banked.` : `Finished ${live.title}. +20 XP banked.`,
            route: "/squad",
          },
          { force: true },
        );
      },
      demoFriendAcceptsTrainTogether: () => {
        const s = get();
        const active = s.social.trainTogether.find((t) => t.status !== "completed");
        if (active) {
          get().completeTrainTogether(active.id);
          return;
        }
        const friend = s.social.friends[0];
        if (!friend) return;
        const id = get().startTrainTogether({ friend, sessionId: "upper-b", sessionTitle: "Upper B", mode: "remote" });
        get().completeTrainTogether(id);
      },
      demoCrewHitsStreakDay: () => {
        set((s) => {
          const crews = s.social.crews.map((crew, idx) => {
            if (idx !== 0) return crew;
            const updatedMembers = crew.members.map((m, mi) => (mi < Math.ceil(crew.members.length / 2) ? { ...m, activeToday: true } : m));
            const nextCrew = { ...crew, members: updatedMembers };
            return { ...nextCrew, streakDays: crewStreakQualified(nextCrew) ? crew.streakDays + 1 : crew.streakDays };
          });
          return { social: { ...s.social, crews } };
        });
        const crew = get().social.crews[0];
        if (crew) {
          get().pushNotification(
            { type: "crew-milestone", category: "social", title: `${crew.name} streak`, body: `Half the group showed up today. Group streak hit ${crew.streakDays} days.`, route: "/squad" },
            { force: true },
          );
        }
      },
      setPrivacy: (patch) =>
        set((s) => ({
          game: { ...s.game, privacy: { ...s.game.privacy, ...patch } },
        })),
      dismissIntro: (key) =>
        set((s) => ({
          game: s.game.seenIntros.includes(key) ? s.game : { ...s.game, seenIntros: [...s.game.seenIntros, key] },
        })),
      clearXpToast: () => set({ xpToast: null }),
      dismissCelebration: () => set({ activeCelebration: null }),
      dismissFreezeNotice: () => set((s) => ({ game: { ...s.game, lastFreezeNotice: null } })),
      dismissSundayResult: () =>
        set((s) => ({
          game: s.game.sundayResult ? { ...s.game, sundayResult: { ...s.game.sundayResult, seen: true } } : s.game,
        })),
      demoAdvanceDay: () =>
        set((s) => {
          const nextOffset = s.game.dayOffset + 1;
          const nextDate = dateKeyFrom(Date.now(), nextOffset);
          return {
            game: { ...s.game, dayOffset: nextOffset, recapForceVisibleDate: nextDate },
            demoCoresClosedDate: null,
            perfectDaySeenDate: null,
            perfectDayXpDate: null,
            sessionCelebrationShown: false,
          };
        }),
      demoMissDay: () => {
        let outcome: "frozen" | "broken" = "frozen";
        set((s) => {
          const missedDate = dateKeyFrom(Date.now(), s.game.dayOffset - 1);
          const res = applyMissedDay(s.game, missedDate);
          outcome = res.outcome;
          return {
            game: res.state,
            streakDays: res.state.streakDays,
            streakLastSecuredDate: res.state.streakLastSecuredDate,
          };
        });
        return outcome;
      },
      demoJumpSunday: () =>
        set((s) => {
          const { state: nextGame, result } = resolveSundayLeague(s.game);
          const nextPoints = s.points + result.pointsWon;
          let celState = { activeCelebration: s.activeCelebration, sessionCelebrationShown: s.sessionCelebrationShown, game: nextGame };
          if (result.outcome === "promoted") {
            celState = enqueueCelebration(celState, {
              id: `league-promo-${result.weekKey}-${result.toTier}`,
              kind: "league_promoted",
              toTier: result.toTier,
              rank: result.rank,
              pointsWon: result.pointsWon,
            });
          }
          return {
            game: celState.game,
            points: nextPoints,
            activeCelebration: celState.activeCelebration,
            sessionCelebrationShown: celState.sessionCelebrationShown,
          };
        }),
      demoGrantXp: (amount = 500) => {
        const s = get();
        const today = gameDateKey(s.game);
        get().dispatchXp({ id: `demo-grant-${uid()}`, type: "demo_grant", amount, label: "Demo XP grant", date: today });
      },
      demoReach30DayStreak: () =>
        set((s) => {
          const today = gameDateKey(s.game);
          const bumped: GameState = {
            ...s.game,
            streakDays: Math.max(30, s.game.streakDays),
            bestStreak: Math.max(31, s.game.bestStreak, 30),
            milestoneDays: Math.max(30, s.game.milestoneDays),
            streakLastSecuredDate: today,
            streakCalendar: { ...s.game.streakCalendar, [today]: "secured" },
          };
          const res = applyStreakMilestones(bumped, { under16: isUnder16(s.dob) });
          const toastNext = res.milestoneXp > 0 ? mergeXpToast(s.xpToast, res.milestoneXp, "30-day streak milestone") : s.xpToast;
          return {
            game: res.state,
            xp: res.state.xp,
            streakDays: res.state.streakDays,
            streakLastSecuredDate: res.state.streakLastSecuredDate,
            xpToast: toastNext,
          };
        }),
      resetGameState: () =>
        set((s) => {
          const social = seedJakeSocialState();
          const game = seedLeaderDemo(seedJakeGameState(), social);
          return {
            game,
            social,
            xp: game.xp,
            streakDays: game.streakDays,
            streakLastSecuredDate: game.streakLastSecuredDate,
            xpToast: null,
            activeCelebration: null,
            sessionCelebrationShown: false,
            demoCoresClosedDate: null,
            perfectDaySeenDate: null,
            perfectDayXpDate: null,
            appearance: s.appearance,
          };
        }),
      securePerfectDay: () =>
        set((s) => {
          const today = todayKey();
          if (s.perfectDayXpDate === today) return s;
          const gDate = gameDateKey(s.game);
          const xpRes = awardXp(s.game, { id: `perfect-${gDate}`, type: "perfect_day", label: "Perfect day", date: gDate });
          const streakRes = secureStreakDay(xpRes.state, { perfect: true, under16: isUnder16(s.dob) });
          let nextGame = streakRes.state;
          if (!nextGame.badges.includes("fuel-perfect")) {
            nextGame = { ...nextGame, badges: [...nextGame.badges, "fuel-perfect"] };
          }
          let celState = enqueueCelebration(
            { activeCelebration: s.activeCelebration, sessionCelebrationShown: s.sessionCelebrationShown, game: nextGame },
            { id: `perfect-${gDate}`, kind: "perfect_day" },
          );
          if (xpRes.leveledUp) {
            celState = enqueueCelebration(celState, {
              id: `lvl-${xpRes.leveledUp.to}`,
              kind: "level_up",
              level: xpRes.leveledUp.to,
              title: xpRes.leveledUp.title,
              titleChanged: xpRes.leveledUp.titleChanged,
            });
          }
          const toastNext = xpRes.awarded > 0 ? mergeXpToast(s.xpToast, xpRes.awarded, "Perfect day") : s.xpToast;
          return {
            game: celState.game,
            xp: celState.game.xp,
            perfectDayXpDate: today,
            streakLastSecuredDate: celState.game.streakLastSecuredDate,
            streakDays: celState.game.streakDays,
            xpToast: toastNext,
            activeCelebration: celState.activeCelebration,
            sessionCelebrationShown: celState.sessionCelebrationShown,
          };
        }),
      dismissPerfectDay: () => set({ perfectDaySeenDate: todayKey() }),
      closeAllCores: () => set({ demoCoresClosedDate: todayKey(), perfectDaySeenDate: null }),
      logRestDay: () =>
        set((s) => {
          const today = todayKey();
          if (s.restDaysLogged.includes(today)) return s;
          const gDate = gameDateKey(s.game);
          const xpRes = awardXp(s.game, {
            id: `rest-${gDate}`,
            type: "rest_day_logged",
            label: "Planned rest logged",
            date: gDate,
            isPlannedRestDay: !s.isTrainingDay,
          });
          const streakRes = secureStreakDay(xpRes.state, { under16: isUnder16(s.dob) });
          const toastNext = xpRes.awarded > 0 ? mergeXpToast(s.xpToast, xpRes.awarded, "Planned rest logged") : s.xpToast;
          return {
            restDaysLogged: [...s.restDaysLogged, today],
            game: streakRes.state,
            xp: streakRes.state.xp,
            streakDays: streakRes.state.streakDays,
            streakLastSecuredDate: streakRes.state.streakLastSecuredDate,
            xpToast: toastNext,
          };
        }),
      setSessionTime: (dayId, time) =>
        set((s) => ({
          sessionTimes: { ...s.sessionTimes, [dayId]: time },
        })),
      applyWorkoutTweak: (dayId, tweak) =>
        set((s) => ({
          workoutTweaks: {
            ...s.workoutTweaks,
            [dayId]: { ...tweak, date: todayKey() },
          },
        })),
      clearWorkoutTweak: (dayId) =>
        set((s) => {
          const next = { ...s.workoutTweaks };
          delete next[dayId];
          return { workoutTweaks: next };
        }),
      scheduleReminder: (r) =>
        set((s) => ({
          scheduledReminders: [
            {
              ...r,
              id: `rem-${uid()}`,
              date: todayKey(),
              fired: false,
            },
            ...s.scheduledReminders,
          ].slice(0, 20),
        })),
      markReminderFired: (id) =>
        set((s) => ({
          scheduledReminders: s.scheduledReminders.map((r) => (r.id === id ? { ...r, fired: true } : r)),
        })),
      addCoachSessionPref: (pref) =>
        set((s) => {
          const today = todayKey();
          const current = s.coachSessionPrefs.date === today ? s.coachSessionPrefs.items : [];
          const clean = pref.trim();
          if (!clean || current.some((x) => x.toLowerCase() === clean.toLowerCase())) return s;
          return { coachSessionPrefs: { date: today, items: [...current, clean].slice(0, 6) } };
        }),
      removeCoachSessionPref: (pref) =>
        set((s) => {
          const today = todayKey();
          const current = s.coachSessionPrefs.date === today ? s.coachSessionPrefs.items : [];
          return { coachSessionPrefs: { date: today, items: current.filter((x) => x !== pref) } };
        }),
      setCoachFeedback: (messageId, value) =>
        set((s) => ({
          coachFeedback: { ...s.coachFeedback, [messageId]: value },
        })),
      reset: () => {
        const fresh = freshUserGameState();
        set({
          ...initialData(),
          game: fresh,
          xp: 0,
          streakDays: 0,
          streakLastSecuredDate: null,
          points: 0,
          scans: 0,
          log: [],
          claimed: [],
          waterMl: {},
          workoutLog: [],
        });
      },
      skipToDemo: () =>
        set((s) => ({
          ...initialData(),
          appearance: s.appearance,
          onboarded: true,
          onboardStep: 0,
          dob: { d: "14", m: "03", y: "1994" },
          profilePersonalised: true,
          usualTrainingTime: "18:00",
        })),
      scan: (skuId, rescan) => {
        const s = get();
        const sku = skuById(skuId);
        const today = s.log.filter((l) => l.date === todayKey());
        const scanPtsToday = today.filter((l) => l.source === "scan").reduce((a, l) => a + l.pts, 0);
        let r: ScanResult;
        if (s.offline) r = { pts: 0, msg: "No signal. We'll check this code when you're back online.", queued: true };
        else if (rescan) r = { pts: 0, msg: "Already redeemed. Each code earns points once." };
        else if (isUnder16(s.dob) && sku.stim !== "non") r = { pts: 0, msg: "This can is 16+." };
        else if (scanPtsToday + 10 > 50) r = { pts: 0, msg: "Daily limit reached. 50 points a day, max." };
        else r = { pts: 10, msg: "Code checked. Points banked." };
        const before = s.points;
        const after = before + r.pts;
        const entry: LogEntry = {
          id: uid(),
          date: todayKey(),
          time: nowTime(),
          meal: "before-training",
          kind: "4core",
          sku: skuId,
          name: sku.name,
          brand: "4Core",
          servingLabel: "1 can (330 ml)",
          qty: 1,
          nutrients: canNutrients(skuId, 1),
          source: r.queued ? "queued" : r.pts ? "scan" : "scan · no pts",
          pts: r.pts,
        };
        const crossed = thresholds(after).filter((t) => t > before && t <= after && !s.claimed.includes(t)).pop();
        if (crossed) r.unlocked = crossed;
        set({ points: after, log: [...s.log, entry], scans: s.scans + 1 });
        return r;
      },
      logManual: (skuId, portion, meal = "before-training") => {
        const sku = skuById(skuId);
        set((s) => ({
          log: [
            ...s.log,
            {
              id: uid(),
              date: todayKey(),
              time: nowTime(),
              meal,
              kind: "4core",
              sku: skuId,
              name: sku.name,
              brand: "4Core",
              servingLabel: portion < 1 ? "Half can (165 ml)" : "1 can (330 ml)",
              qty: portion,
              nutrients: canNutrients(skuId, portion),
              source: "manual",
              pts: 0,
            },
          ],
        }));
      },
      logFood: (entry, recentItem) =>
        set((s) => {
          const today = todayKey();
          const gDate = gameDateKey(s.game);
          const id = uid();
          const newEntry: LogEntry = {
            ...entry,
            id,
            date: today,
            time: entry.time ?? nowTime(),
            meal: normalizeMealType(entry.meal),
            pts: 0,
          };
          const nextLog = [...s.log, newEntry];
          const nextRecents = recentItem
            ? [recentItem, ...s.recents.filter((r) => r.id !== recentItem.id)].slice(0, 12)
            : s.recents;
          // Learn a usual when the same food is logged 2+ times
          let nextSavedMeals = s.savedMeals;
          if (newEntry.kind === "food") {
            const matchCount = nextLog.filter((l) => l.kind === "food" && l.name.toLowerCase() === newEntry.name.toLowerCase()).length;
            const alreadySaved = nextSavedMeals.some(
              (m) => m.items.length === 1 && m.items[0]?.name.toLowerCase() === newEntry.name.toLowerCase(),
            );
            if (matchCount >= 2 && !alreadySaved) {
              const item: SavedMealItem = {
                kind: "food",
                name: newEntry.name,
                ...(newEntry.brand ? { brand: newEntry.brand } : {}),
                servingLabel: newEntry.servingLabel,
                qty: newEntry.qty,
                nutrients: newEntry.nutrients,
              };
              nextSavedMeals = [
                {
                  id: `usual-${uid()}`,
                  name: newEntry.name,
                  meal: newEntry.meal,
                  items: [item],
                },
                ...nextSavedMeals,
              ].slice(0, 12);
            }
          }
          if (entry.kind === "4core") {
            // Can logging never earns XP.
            return { log: nextLog, recents: nextRecents, savedMeals: nextSavedMeals };
          }
          let nextGame = s.game;
          let toastNext = s.xpToast;
          let celState = { activeCelebration: s.activeCelebration, sessionCelebrationShown: s.sessionCelebrationShown, game: nextGame };
          const mealRes = awardXp(nextGame, { id: `meal-${id}`, type: "meal_logged", label: "Meal logged", date: gDate });
          nextGame = mealRes.state;
          if (mealRes.awarded > 0) toastNext = mergeXpToast(toastNext, mealRes.awarded, "Meal logged");
          if (mealRes.leveledUp) {
            celState = enqueueCelebration({ ...celState, game: nextGame }, { id: `lvl-${mealRes.leveledUp.to}`, kind: "level_up", level: mealRes.leveledUp.to, title: mealRes.leveledUp.title, titleChanged: mealRes.leveledUp.titleChanged });
            nextGame = celState.game;
          }
          const todayFood = nextLog.filter((l) => l.date === today);
          const totals = sumNutrients(todayFood.map((l) => l.nutrients));
          const targets = computeTargets(s.profile, userAge(s.dob), s.isTrainingDay);
          if (totals.protein >= targets.protein) {
            const pRes = awardXp(nextGame, { id: `protein-${gDate}`, type: "protein_target_hit", label: "Protein target hit", date: gDate });
            nextGame = pRes.state;
            if (pRes.awarded > 0) toastNext = mergeXpToast(toastNext, pRes.awarded, "Protein target hit");
          }
          const mealSlots = new Set(todayFood.filter((l) => l.kind === "food").map((l) => l.meal));
          if (mealSlots.size >= 3) {
            const fullRes = awardXp(nextGame, { id: `foodlog-${gDate}`, type: "food_log_complete", label: "Full day logged", date: gDate });
            nextGame = fullRes.state;
            if (fullRes.awarded > 0) toastNext = mergeXpToast(toastNext, fullRes.awarded, "Full day logged");
          }
          const streakRes = secureStreakDay(nextGame, { under16: isUnder16(s.dob) });
          nextGame = streakRes.state;
          return {
            log: nextLog,
            recents: nextRecents,
            savedMeals: nextSavedMeals,
            game: nextGame,
            xp: nextGame.xp,
            streakDays: nextGame.streakDays,
            streakLastSecuredDate: nextGame.streakLastSecuredDate,
            xpToast: toastNext,
            activeCelebration: celState.activeCelebration,
            sessionCelebrationShown: celState.sessionCelebrationShown,
          };
        }),
      deleteLog: (id) => set((s) => ({ log: s.log.filter((l) => l.id !== id) })),
      restoreLogEntry: (entry) => set((s) => ({ log: s.log.some((l) => l.id === entry.id) ? s.log : [...s.log, entry] })),
      addWater: (ml) =>
        set((s) => {
          const k = todayKey();
          const gDate = gameDateKey(s.game);
          const cur = s.waterMl[k] ?? 0;
          const nextWater = Math.max(0, cur + ml);
          const canFluid = s.log.filter((l) => l.date === k && l.kind === "4core").reduce((sum, l) => sum + l.qty * CAN_FLUID_ML, 0);
          const targets = computeTargets(s.profile, userAge(s.dob), s.isTrainingDay);
          let nextGame = s.game;
          let toastNext = s.xpToast;
          if (nextWater + canFluid >= targets.waterMl) {
            const wRes = awardXp(nextGame, { id: `water-${gDate}`, type: "water_target_hit", label: "Water target hit", date: gDate });
            nextGame = wRes.state;
            if (wRes.awarded > 0) toastNext = mergeXpToast(toastNext, wRes.awarded, "Water target hit");
            const streakRes = secureStreakDay(nextGame, { under16: isUnder16(s.dob) });
            nextGame = streakRes.state;
          }
          return {
            waterMl: { ...s.waterMl, [k]: nextWater },
            game: nextGame,
            xp: nextGame.xp,
            streakDays: nextGame.streakDays,
            streakLastSecuredDate: nextGame.streakLastSecuredDate,
            xpToast: toastNext,
          };
        }),
      toggleFavourite: (item) =>
        set((s) => {
          const exists = s.favourites.some((f) => f.id === item.id);
          return {
            favourites: exists ? s.favourites.filter((f) => f.id !== item.id) : [item, ...s.favourites].slice(0, 24),
          };
        }),
      saveMeal: (name, items) =>
        set((s) => ({
          savedMeals: [...s.savedMeals, { id: `meal-${uid()}`, name: name.trim() || "Saved meal", items }],
        })),
      deleteSavedMeal: (id) => set((s) => ({ savedMeals: s.savedMeals.filter((m) => m.id !== id) })),
      logSavedMeal: (mealId, mealSlot) =>
        set((s) => {
          const m = s.savedMeals.find((x) => x.id === mealId);
          if (!m) return s;
          const date = todayKey();
          const time = nowTime();
          const entries: LogEntry[] = m.items.map((it) => ({
            id: uid(),
            date,
            time,
            meal: mealSlot,
            kind: it.kind,
            ...(it.sku ? { sku: it.sku } : {}),
            name: it.name,
            ...(it.brand ? { brand: it.brand } : {}),
            servingLabel: it.servingLabel,
            qty: it.qty,
            nutrients: it.nutrients,
            source: "recipe",
            pts: 0,
          }));
          return { log: [...s.log, ...entries] };
        }),
      logWorkout: (entry) =>
        (() => {
          set((s) => {
          const wkId = `wk-${entry.cardio ? "cardio" : "strength"}-${uid()}`;
          const gDate = gameDateKey(s.game);
          const nextWorkouts = [...s.workoutLog, { ...entry, id: wkId }];
          let nextGame = s.game;
          let toastNext = s.xpToast;
          let celState = { activeCelebration: s.activeCelebration, sessionCelebrationShown: s.sessionCelebrationShown, game: nextGame };
          const wRes = awardXp(nextGame, { id: `workout-${wkId}`, type: "workout_finished", label: "Workout finished", date: gDate });
          nextGame = wRes.state;
          if (wRes.awarded > 0) toastNext = mergeXpToast(toastNext, wRes.awarded, "Workout finished");
          if (wRes.leveledUp) {
            celState = enqueueCelebration({ ...celState, game: nextGame }, { id: `lvl-${wRes.leveledUp.to}`, kind: "level_up", level: wRes.leveledUp.to, title: wRes.leveledUp.title, titleChanged: wRes.leveledUp.titleChanged });
            nextGame = celState.game;
          }
          const prCount = Math.min(3, entry.prs?.length ?? 0);
          for (let i = 0; i < prCount; i += 1) {
            const prRes = awardXp(nextGame, { id: `pr-${wkId}-${i}`, type: "new_pr", workoutId: wkId, label: "New personal record", date: gDate });
            nextGame = prRes.state;
            if (prRes.awarded > 0) toastNext = mergeXpToast(toastNext, prRes.awarded, "New personal record");
          }
          const badges = new Set(nextGame.badges);
          if (nextWorkouts.length >= 1) badges.add("strength-first");
          if (nextWorkouts.length >= 10) badges.add("strength-10");
          const totalPrs = nextWorkouts.reduce((acc, w) => acc + (w.prs?.length ?? 0), 0);
          if (totalPrs >= 3) badges.add("strength-pr");
          const totalVol = nextWorkouts.reduce((acc, w) => acc + (w.volumeKg ?? 0), 0);
          if (totalVol >= 25000) badges.add("strength-volume");
          nextGame = { ...nextGame, badges: Array.from(badges) };
          const streakRes = secureStreakDay(nextGame, { under16: isUnder16(s.dob) });
          nextGame = streakRes.state;
          return {
            workoutLog: nextWorkouts,
            isTrainingDay: true,
            readiness: { ...s.readiness, lastLoad: "high" },
            game: nextGame,
            xp: nextGame.xp,
            streakDays: nextGame.streakDays,
            streakLastSecuredDate: nextGame.streakLastSecuredDate,
            xpToast: toastNext,
            activeCelebration: celState.activeCelebration,
            sessionCelebrationShown: celState.sessionCelebrationShown,
          };
          });
          const activeTt = get().social.trainTogether.find((t) => t.status === "active");
          if (activeTt) {
            get().completeTrainTogether(activeTt.id);
          }
        })(),
      sendChatMessage: (chatId, rawText) => {
        const current = get();
        const age = userAge(current.dob);
        if (!canUseMessaging(age, current.messagingEnabled)) {
          return { ok: false, reason: age < 16 ? "Messaging is for 16 and over." : "Messaging is switched off in Settings." };
        }
        const moderated = moderateChatMessage(rawText, age);
        if (!moderated.ok) return moderated;
        const newMessage = {
          id: `msg-${uid()}`,
          senderId: "self",
          senderName: current.name,
          text: moderated.text,
          sentAt: new Date().toISOString(),
          readBy: ["self"],
          reactions: {},
        };
        let found = false;
        set((s) => ({
          chats: s.chats.map((thread) => {
            if (thread.id !== chatId) return thread;
            found = true;
            return { ...thread, messages: [...thread.messages, newMessage] };
          }),
        }));
        return found ? { ok: true, masked: moderated.masked } : { ok: false, reason: "That chat is no longer available." };
      },
      markChatRead: (chatId) => set((s) => ({
        chats: s.chats.map((thread) => thread.id === chatId ? markThreadRead(thread) : thread),
      })),
      toggleChatReaction: (chatId, messageId, reaction) => set((s) => ({
        chats: s.chats.map((thread) => thread.id === chatId ? toggleMessageReaction(thread, messageId, reaction) : thread),
      })),
      setMessagingEnabled: (messagingEnabled) => set({ messagingEnabled }),
      setProgramme: (programmeId, week) =>
        set((s) => ({
          programmeId,
          programmeWeek: week ?? s.programmeWeek,
        })),
      saveActiveWorkout: (activeWorkout) => set({ activeWorkout }),
      setWorkoutSound: (workoutSound) => set({ workoutSound }),
      setCoachMessages: (coachMessages) => set({ coachMessages }),
      clearCoachMessages: () => set({ coachMessages: [] }),
      archiveCoachThread: (messages) =>
        set((s) => {
          if (!messages || messages.length === 0) return {};
          const firstUser = messages.find((m) => m.role === "user");
          const rawTitle = firstUser
            ? firstUser.parts
                .filter((p): p is { type: "text"; text: string } => p.type === "text")
                .map((p) => p.text)
                .join("")
                .trim()
            : "Coach chat";
          const title = rawTitle.length > 52 ? `${rawTitle.slice(0, 52)}...` : rawTitle || "Coach chat";
          const lastId = messages[messages.length - 1]?.id ?? uid();
          const existingIdx = s.coachHistory.findIndex((c) => c.id === `thread-${messages[0]?.id ?? lastId}`);
          const entry: CoachConversation = {
            id: `thread-${messages[0]?.id ?? lastId}`,
            title,
            date: todayKey(),
            messages,
          };
          const nextHistory =
            existingIdx >= 0
              ? s.coachHistory.map((c, idx) => (idx === existingIdx ? entry : c))
              : [entry, ...s.coachHistory].slice(0, 20);
          return { coachHistory: nextHistory };
        }),
      markWeeklyRecapSeen: (weeklyRecapSeenWeek) => set({ weeklyRecapSeenWeek }),
      markMorningDigestSent: (morningDigestSentDate) => set({ morningDigestSentDate }),
      setDailyBriefing: (dailyBriefing) => set({ dailyBriefing }),
      claim: (at, founders) =>
        set((s) => ({ claimed: [...s.claimed, at], foundersClaimed: founders ? s.foundersClaimed + 1 : s.foundersClaimed })),
      redeemOffer: (id) =>
        set((s) => ({
          redeemedOffers: s.redeemedOffers.includes(id) ? s.redeemedOffers : [...s.redeemedOffers, id],
        })),
      pushNotification: (n, opts) => {
        const s = get();
        if (!opts?.force) {
          const isGameSocial =
            n.category === "social" || n.type === "streak-risk" || n.type === "league-update";
          if (isGameSocial && !canSendGameSocialPush(s.social.gameSocialPushTimestamps)) {
            return { delivered: false, reason: "Daily game/social push limit reached (1/day)" };
          }
          if (n.type === "post-reaction" && !canSendReactionBatch(s.social.reactionBatchTimestamps)) {
            return { delivered: false, reason: "Reactions are batched once per hour" };
          }
          const gate = canDeliverScheduledPush({
            category: n.category,
            ...(n.promotional !== undefined ? { promotional: n.promotional } : {}),
            prefs: s.notif,
            quietHours: s.quietHours,
            marketingConsent: s.consents.marketing,
            age: userAge(s.dob),
            promoPushTimestamps: s.promoPushTimestamps,
          });
          if (!gate.allowed) return { delivered: false, ...(gate.reason ? { reason: gate.reason } : {}) };
        }
        const item: AppNotification = {
          ...n,
          id: `notif-${uid()}`,
          createdAt: new Date().toISOString(),
          read: false,
        };
        set((cur) => ({
          notifications: [item, ...cur.notifications].slice(0, 40),
          activeBanner: item,
          promoPushTimestamps: n.promotional ? [...cur.promoPushTimestamps, Date.now()].slice(-20) : cur.promoPushTimestamps,
          social: {
            ...cur.social,
            gameSocialPushTimestamps:
              n.category === "social" || n.type === "streak-risk" || n.type === "league-update"
                ? [...cur.social.gameSocialPushTimestamps, Date.now()].slice(-10)
                : cur.social.gameSocialPushTimestamps,
            reactionBatchTimestamps:
              n.type === "post-reaction"
                ? [...cur.social.reactionBatchTimestamps, Date.now()].slice(-10)
                : cur.social.reactionBatchTimestamps,
          },
        }));
        void tryWebNotification(item.title, item.body);
        return { delivered: true };
      },
      dismissBanner: () => set({ activeBanner: null }),
      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((x) => (x.id === id ? { ...x, read: true } : x)),
        })),
      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((x) => ({ ...x, read: true })),
        })),
      markScheduledFired: (type, date) =>
        set((s) => ({
          firedScheduledDates: { ...s.firedScheduledDates, [type]: date },
        })),
      dismissTip: (id) =>
        set((s) => ({
          dismissedTips: s.dismissedTips.includes(id) ? s.dismissedTips : [...s.dismissedTips, id],
        })),
      setTabState: (route, patch) =>
        set((s) => {
          const prev = s.tabState[route] ?? { scrollY: 0 };
          const next: { scrollY: number; segment?: string } = {
            scrollY: patch.scrollY ?? prev.scrollY,
          };
          const seg = patch.segment ?? prev.segment;
          if (seg !== undefined) next.segment = seg;
          if (prev.scrollY === next.scrollY && prev.segment === next.segment) return s;
          return { tabState: { ...s.tabState, [route]: next } };
        }),
      toggleEquipment: (eq) =>
        set((s) => {
          const cur = s.equipmentOwned ?? ALL_EQUIPMENT;
          const has = cur.includes(eq);
          const next = has ? cur.filter((x) => x !== eq) : [...cur, eq];
          return { equipmentOwned: next.length > 0 ? next : ["bodyweight"] };
        }),
      setPlanSwap: (dayId, slotIndex, exerciseId) =>
        set((s) => ({
          planSwaps: { ...s.planSwaps, [`${dayId}:${slotIndex}`]: exerciseId },
        })),
      refreshDemoDate: () =>
        set((s) => {
          const next = refreshSeededDemoForToday(s);
          return next === s ? s : { log: next.log, waterMl: next.waterMl, workoutLog: next.workoutLog, notifications: next.notifications };
        }),
      updatePendingOnboarding: (patch) =>
        set((s) => ({
          pendingOnboarding: { ...s.pendingOnboarding, ...patch },
        })),
      recordOnboardingFirstDrink: () =>
        set((s) => {
          const k = todayKey();
          const gDate = gameDateKey(s.game);
          const already = s.pendingOnboarding.firstDrinkLogged;
          const curWater = s.waterMl[k] ?? 0;
          const nextWater = already ? curWater : curWater + 250;
          let nextGame = s.game;
          if (!already) {
            const xpRes = awardXp(nextGame, {
              id: `onboarding-first-drink-${gDate}`,
              type: "water_target_hit",
              label: "First drink logged",
              date: gDate,
            });
            nextGame = {
              ...xpRes.state,
              xp: Math.max(10, s.game.xp + 10),
              streakDays: Math.max(1, s.game.streakDays),
              bestStreak: Math.max(1, s.game.bestStreak),
              streakLastSecuredDate: k,
              streakCalendar: { ...s.game.streakCalendar, [k]: "secured" as const },
              activeDays: Math.max(1, s.game.activeDays),
            };
          }
          return {
            waterMl: { ...s.waterMl, [k]: nextWater },
            game: nextGame,
            xp: nextGame.xp,
            streakDays: nextGame.streakDays,
            streakLastSecuredDate: nextGame.streakLastSecuredDate,
            pendingOnboarding: { ...s.pendingOnboarding, firstDrinkLogged: true },
          };
        }),
      commitOnboarding: ({ provider, email, firstName }) => {
        const cur = get();
        const pending = cur.pendingOnboarding;
        if (!pending.healthConsent) {
          return { ok: false, reason: "Please agree to health and training data use to continue." };
        }
        const dt = parseDob(pending.dob);
        const age = dt ? ageOf(dt) : 18;
        const defaults = ageBandDefaults(age);
        const chosenGoal = pending.goal ?? "build";
        const generated = generateTrainingPlan({ days: pending.trainingDays, goal: chosenGoal, age, preferences: { ...DEFAULT_PLAN_PREFS, split: pending.split ?? "auto" } });
        const prog = generated.feasible ? generated : programmeForGoal(chosenGoal);
        const usualTime = timeForTrainingSlot(pending.timeSlot);
        const canBonus = pending.canCode ? 10 : 0;
        const cleanName = firstName?.trim() || "Alex";
        const handleSlug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "alex";
        const nextEmail = email?.trim() || (provider === "apple" ? `${handleSlug}@icloud.com` : provider === "google" ? `${handleSlug}@gmail.com` : `${handleSlug}@4corefuel.com`);
        const today = todayKey();
        const fresh = freshData();
        const nextPrivacy: PrivacySettings = {
          visibility: defaults.socialEnabledByDefault ? "friends" : "private",
          leagues: defaults.socialEnabledByDefault,
          shareWorkouts: defaults.socialEnabledByDefault,
          sharePrs: defaults.socialEnabledByDefault,
          shareStreak: defaults.socialEnabledByDefault,
          shareLevel: defaults.socialEnabledByDefault,
        };
        const freshGame = freshUserGameState();
        const committedGame: GameState = {
          ...freshGame,
          xp: 10,
          weeklyXp: 10,
          activeDays: 1,
          streakDays: 1,
          bestStreak: 1,
          milestoneDays: 1,
          streakLastSecuredDate: today,
          streakCalendar: { [today]: "secured" as const },
          privacy: nextPrivacy,
        };
        const firstWaterMl = pending.firstDrinkLogged ? { [today]: Math.max(250, cur.waterMl[today] ?? 250) } : {};
        set((s) => ({
          ...fresh,
          startedDate: today,
          sessionFeedback: [], feedbackList: [], answeredCheckins: [],
          appearance: s.appearance,
          onboarded: true,
          onboardStep: 0,
          name: cleanName,
          email: nextEmail,
          dob: pending.dob,
          profile: {
            ...FRESH_PROFILE,
            goal: chosenGoal,
            trainingDays: pending.trainingDays,
          },
          profilePersonalised: false,
          generatedProgramme: generated.feasible ? generated : null,
          planPreferences: generated.preferences,
          programmeId: prog.id,
          programmeWeek: 1,
          usualTrainingTime: usualTime,
          points: 10 + canBonus,
          scans: canBonus > 0 ? 1 : 0,
          waterMl: firstWaterMl,
          xp: committedGame.xp,
          streakDays: committedGame.streakDays,
          streakLastSecuredDate: committedGame.streakLastSecuredDate,
          game: committedGame,
          social: { ...freshSocialState(`@${handleSlug}`), crews: defaults.canJoinSquad ? cur.social.crews.filter((g) => g.inviteCode.toLowerCase() === pending.inviteCode?.toLowerCase()).map((g) => ({ ...g, members: g.members.filter((m) => m.id !== "self") })) : [] },
          apps: { apple: false, strava: false, garmin: false },
          consents: {
            terms: true,
            health: true,
            location: false,
            marketing: defaults.hideMarketingCheckbox ? false : pending.marketingConsent,
          },
          notif: {
            ...defaultNotifPrefsForAge(age),
            training: false,
            sessionReminders: false,
            morningDigest: false,
            streakAtRisk: false,
            offers: defaults.hideMarketingCheckbox ? false : pending.marketingConsent,
            social: defaults.socialEnabledByDefault,
            squadActivity: defaults.socialEnabledByDefault,
          },
          gettingStartedDismissed: false,
        }));
        return { ok: true };
      },
      joinInvitedSquad: (inviteCode) => {
        const result = get().joinCrewByCode(inviteCode);
        if (result.ok) set({ joinedInviteSquad: inviteCode });
        return { ok: result.ok, ...(result.reason ? { reason: result.reason } : {}), ...(result.name ? { squadName: result.name } : {}) };
      },
      dismissGettingStarted: () => set({ gettingStartedDismissed: true }),
      deleteAllData: () => {
        set({
          ...freshData(),
        });
        if (typeof window !== "undefined") {
          try {
            window.localStorage.removeItem("4core-demo");
          } catch {
            // ignore storage errors
          }
        }
      },
    }),
    {
      name: "4core-demo",
      version: 18,
      skipHydration: true,
      storage: createJSONStorage((): StateStorage =>
        typeof window === "undefined"
          ? { getItem: () => null, setItem: () => {}, removeItem: () => {} }
          : window.localStorage,
      ),
      migrate: (persisted, version) => {
        if (!persisted || typeof persisted !== "object") return freshData();
        const p = persisted as Record<string, unknown>;
        const storedProfile = p["profile"] as Partial<UserProfile> | undefined;
        const hasProfileStats =
          Boolean(storedProfile) &&
          typeof storedProfile?.heightCm === "number" &&
          storedProfile.heightCm > 0 &&
          typeof storedProfile?.weightKg === "number" &&
          storedProfile.weightKg > 0 &&
          Boolean(storedProfile?.goal);
        if (version >= 14 && p["game"] && typeof p["game"] === "object" && p["social"] && typeof p["social"] === "object" && p["profile"] && p["workoutLog"] && p["quietHours"] && Array.isArray(p["chats"])) {
          const upgraded = upgradeGroups(refreshSeededDemoForToday(persisted as Data));
          if (upgraded.email === "jake.morgan@icloud.com") {
            const seeded = seedJakeSocialState().friends;
            upgraded.social = { ...upgraded.social, friends: [...upgraded.social.friends, ...seeded.filter(f=>['fr-sam','fr-jas','fr-maya'].includes(f.id)&&!upgraded.social.friends.some(x=>x.id===f.id)&&!upgraded.social.blockedIds.includes(f.id))] };
            upgraded.gettingStartedDismissed = true;
            if (version < 18 || upgraded.programmeId === "build-upper-lower" || !upgraded.generatedProgramme) {
              const plan = demoJakePlan();
              upgraded.generatedProgramme = plan;
              upgraded.planPreferences = { ...JAKE_PLAN_PREFS };
              upgraded.programmeId = plan.id;
              const userWorkouts = upgraded.workoutLog.filter(w => !SEED_WORKOUT_PREFIXES.some(prefix => w.id.startsWith(prefix)));
              upgraded.workoutLog = [...seedJakeWorkouts(), ...userWorkouts];
            } else if (!upgraded.workoutLog.some(w => w.id.startsWith("history-12w-"))) {
              upgraded.workoutLog = [...seedJakeWorkouts().filter(w => w.id.startsWith("history-12w-")), ...upgraded.workoutLog];
            }
            if (version < 18 || !upgraded.workoutPosts) {
              const userPosts = (upgraded.workoutPosts ?? []).filter(post => !post.id.startsWith("post-demo-"));
              upgraded.workoutPosts = [...userPosts, ...seedWorkoutPosts()];
            }
          } else if (!upgraded.workoutPosts) {
            upgraded.workoutPosts = [];
          }
          return upgraded;
        }
        const base = initialData();
        const oldLog = Array.isArray(p["log"]) ? (p["log"] as Array<Record<string, unknown>>).map(migrateLogEntry) : base.log;
        const oldNotif = p["notif"] as Record<string, unknown> | undefined;
        const migratedNotif: NotifPrefs =
          oldNotif && typeof oldNotif["fuel"] === "boolean"
            ? {
                ...defaultNotifPrefsForAge(32),
                ...(oldNotif as unknown as NotifPrefs),
                social: typeof oldNotif["social"] === "boolean" ? oldNotif["social"] : true,
                squadActivity: typeof oldNotif["squadActivity"] === "boolean" ? oldNotif["squadActivity"] : (typeof oldNotif["social"] === "boolean" ? oldNotif["social"] : true),
                morningDigest: typeof oldNotif["morningDigest"] === "boolean" ? oldNotif["morningDigest"] : true,
                morningDigestTime: typeof oldNotif["morningDigestTime"] === "string" ? oldNotif["morningDigestTime"] : "08:00",
                sessionReminders: typeof oldNotif["sessionReminders"] === "boolean" ? oldNotif["sessionReminders"] : true,
                streakAtRisk: typeof oldNotif["streakAtRisk"] === "boolean" ? oldNotif["streakAtRisk"] : true,
              }
            : defaultNotifPrefsForAge(32);
        const migrated: Data = {
          ...base,
          ...(p as Partial<Data>),
          activeWorkout: (p["activeWorkout"] && typeof p["activeWorkout"] === "object") ? (p["activeWorkout"] as ActiveWorkoutDraft) : null,
          workoutSound: typeof p["workoutSound"] === "boolean" ? p["workoutSound"] : true,
          coachHistory: Array.isArray(p["coachHistory"]) ? (p["coachHistory"] as CoachConversation[]) : [],
          weeklyRecapSeenWeek: typeof p["weeklyRecapSeenWeek"] === "string" ? p["weeklyRecapSeenWeek"] : null,
          morningDigestSentDate: typeof p["morningDigestSentDate"] === "string" ? p["morningDigestSentDate"] : null,
          game: (p["game"] && typeof p["game"] === "object") ? (p["game"] as GameState) : base.game,
          social: (p["social"] && typeof p["social"] === "object") ? (p["social"] as SocialState) : base.social,
          xp: (p["game"] && typeof p["game"] === "object" && typeof (p["game"] as GameState).xp === "number") ? (p["game"] as GameState).xp : base.game.xp,
          streakDays: (p["game"] && typeof p["game"] === "object" && typeof (p["game"] as GameState).streakDays === "number") ? (p["game"] as GameState).streakDays : base.game.streakDays,
          streakLastSecuredDate: (p["game"] && typeof p["game"] === "object") ? (p["game"] as GameState).streakLastSecuredDate : base.game.streakLastSecuredDate,
          xpToast: null,
          activeCelebration: null,
          sessionCelebrationShown: false,
          appearance: (p["appearance"] === "light" || p["appearance"] === "dark" || p["appearance"] === "system") ? p["appearance"] : base.appearance,
          usualTrainingTime: typeof p["usualTrainingTime"] === "string" ? p["usualTrainingTime"] : base.usualTrainingTime,
          sessionTimes: (p["sessionTimes"] && typeof p["sessionTimes"] === "object") ? (p["sessionTimes"] as Record<string, string>) : base.sessionTimes,
          workoutTweaks: (p["workoutTweaks"] && typeof p["workoutTweaks"] === "object") ? (p["workoutTweaks"] as Record<string, WorkoutTweak>) : base.workoutTweaks,
          coachFeedback: (p["coachFeedback"] && typeof p["coachFeedback"] === "object") ? (p["coachFeedback"] as Record<string, "up" | "down">) : base.coachFeedback,
          coachSessionPrefs: (p["coachSessionPrefs"] && typeof p["coachSessionPrefs"] === "object") ? (p["coachSessionPrefs"] as { date: string; items: string[] }) : base.coachSessionPrefs,
          scheduledReminders: Array.isArray(p["scheduledReminders"]) ? (p["scheduledReminders"] as ScheduledReminder[]) : base.scheduledReminders,
          notif: migratedNotif,
          quietHours: (p["quietHours"] as QuietHours | undefined) ?? base.quietHours,
          notifications: Array.isArray(p["notifications"]) ? (p["notifications"] as AppNotification[]) : base.notifications,
          activeBanner: null,
          redeemedOffers: Array.isArray(p["redeemedOffers"]) ? (p["redeemedOffers"] as string[]) : base.redeemedOffers,
          promoPushTimestamps: Array.isArray(p["promoPushTimestamps"]) ? (p["promoPushTimestamps"] as number[]) : base.promoPushTimestamps,
          firedScheduledDates: (p["firedScheduledDates"] && typeof p["firedScheduledDates"] === "object") ? (p["firedScheduledDates"] as Record<string, string>) : {},
          dismissedTips: Array.isArray(p["dismissedTips"]) ? (p["dismissedTips"] as string[]) : [],
          tabState: (p["tabState"] && typeof p["tabState"] === "object") ? (p["tabState"] as Record<string, { scrollY: number; segment?: string }>) : {},
          equipmentOwned: Array.isArray(p["equipmentOwned"]) && (p["equipmentOwned"] as EquipmentType[]).length > 0 ? (p["equipmentOwned"] as EquipmentType[]) : [...ALL_EQUIPMENT],
          planSwaps: (p["planSwaps"] && typeof p["planSwaps"] === "object") ? (p["planSwaps"] as Record<string, string>) : {},
          advancedStats: typeof p["advancedStats"] === "boolean" ? p["advancedStats"] : false,
          pendingOnboarding: (p["pendingOnboarding"] && typeof p["pendingOnboarding"] === "object") ? { ...defaultPendingOnboarding(), ...(p["pendingOnboarding"] as Partial<PendingOnboarding>) } : defaultPendingOnboarding(),
          gettingStartedDismissed: typeof p["gettingStartedDismissed"] === "boolean" ? p["gettingStartedDismissed"] : false,
          joinedInviteSquad: typeof p["joinedInviteSquad"] === "string" ? p["joinedInviteSquad"] : null,
          profile: (p["profile"] as UserProfile | undefined) ?? base.profile,
          profilePersonalised: Boolean(p["profilePersonalised"]) || hasProfileStats,
          isTrainingDay: typeof p["isTrainingDay"] === "boolean" ? p["isTrainingDay"] : base.isTrainingDay,
          programmeId: typeof p["programmeId"] === "string" ? p["programmeId"] : base.programmeId,
          programmeWeek: typeof p["programmeWeek"] === "number" ? p["programmeWeek"] : base.programmeWeek,
          workoutLog: Array.isArray(p["workoutLog"]) ? (p["workoutLog"] as WorkoutEntry[]) : base.workoutLog,
          apps: { ...base.apps, ...((p["apps"] && typeof p["apps"] === "object") ? p["apps"] as Partial<Data["apps"]> : {}) },
          chats: Array.isArray(p["chats"]) ? p["chats"] as ChatThread[] : (p["email"] === "jake.morgan@icloud.com" ? seedDemoChats() : []),
          messagingEnabled: typeof p["messagingEnabled"] === "boolean" ? p["messagingEnabled"] : true,
          readiness: (p["readiness"] as ReadinessMetrics | undefined) ?? base.readiness,
          coachMessages: Array.isArray(p["coachMessages"]) ? (p["coachMessages"] as UIMessage[]) : base.coachMessages,
          dailyBriefing: (p["dailyBriefing"] as DailyBriefing | null | undefined) ?? base.dailyBriefing,
          waterMl: (p["waterMl"] as Record<string, number> | undefined) ?? base.waterMl,
          favourites: Array.isArray(p["favourites"]) ? (p["favourites"] as FoodItem[]) : base.favourites,
          recents: Array.isArray(p["recents"]) ? (p["recents"] as FoodItem[]) : base.recents,
          savedMeals:
            Array.isArray(p["savedMeals"]) && (p["savedMeals"] as SavedMeal[]).length >= 2
              ? (p["savedMeals"] as SavedMeal[]).map(migrateSavedMeal)
              : base.savedMeals,
          weekHistory: Array.isArray(p["weekHistory"]) ? (p["weekHistory"] as DaySummary[]) : base.weekHistory,
          log: oldLog,
        };
        return upgradeGroups(refreshSeededDemoForToday(migrated));
      },
      partialize: ({
        createUserGroup: _group1,
        updateUserGroup: _group2,
        addGroupMember: _group3,
        removeGroupMember: _group4,
        leaveUserGroup: _group5,
        settleGroupLeaders: _group6,
        seeLeaderBadge: _group7,
        replayLeaderBadge: _group8,
        set: _a,
        setAppearance: _a1,
        dispatchXp: _g1,
        recordCoachAction: _g2,
        claimDailyQuestXp: _g3,
        claimWeeklyQuestXp: _g4,
        inviteDemoFriend: _g5,
        buyStreakFreeze: _g6,
        repairMissedStreak: _g7,
        claimWalletReward: _g8,
        redeemWalletReward: _s0,
        acceptFriendRequest: _s1,
        declineFriendRequest: _s2,
        sendFriendRequest: _s3,
        toggleFeedReaction: _s4,
        blockPerson: _s5,
        reportPerson: _s6,
        createChallenge: _s7,
        acceptPendingChallenge: _s8,
        finishChallenge: _s9,
        startTrainTogether: _s10,
        completeTrainTogether: _s11,
        joinCrewByCode: _s12,
        demoReceiveFriendRequest: _s13,
        demoFriendPostsPr: _s14,
        demoFinishLiveDuel: _s15,
        demoFriendAcceptsTrainTogether: _s16,
        demoCrewHitsStreakDay: _s17,
        setPrivacy: _g9,
        dismissIntro: _g10,
        clearXpToast: _g11,
        dismissCelebration: _g12,
        dismissFreezeNotice: _g13,
        dismissSundayResult: _g14,
        demoAdvanceDay: _g15,
        demoMissDay: _g16,
        demoJumpSunday: _g17,
        demoGrantXp: _g18,
        demoReach30DayStreak: _g19,
        resetGameState: _g20,
        xpToast: _g21,
        activeCelebration: _g22,
        sessionCelebrationShown: _g23,
        securePerfectDay: _a1a,
        dismissPerfectDay: _a1b,
        closeAllCores: _a1c,
        logRestDay: _a1d,
        setSessionTime: _a2,
        applyWorkoutTweak: _a3,
        clearWorkoutTweak: _a4,
        scheduleReminder: _a5,
        markReminderFired: _a6,
        addCoachSessionPref: _a7,
        removeCoachSessionPref: _a8,
        setCoachFeedback: _a9,
        reset: _b,
        skipToDemo: _c,
        scan: _d,
        logManual: _e,
        logFood: _f,
        deleteLog: _g,
        restoreLogEntry: _g0,
        addWater: _h,
        toggleFavourite: _i,
        saveMeal: _j,
        deleteSavedMeal: _k,
        logSavedMeal: _l,
        logWorkout: _n,
        sendChatMessage: _chat1,
        markChatRead: _chat2,
        toggleChatReaction: _chat3,
        setMessagingEnabled: _chat4,
        setProgramme: _o,
        saveActiveWorkout: _o1,
        setWorkoutSound: _o2,
        setCoachMessages: _p,
        clearCoachMessages: _q,
        archiveCoachThread: _q1,
        markWeeklyRecapSeen: _q2,
        markMorningDigestSent: _q3,
        setDailyBriefing: _r,
        claim: _m,
        redeemOffer: _s,
        pushNotification: _t,
        dismissBanner: _u,
        markNotificationRead: _v,
        markAllNotificationsRead: _w,
        markScheduledFired: _w1,
        dismissTip: _w2,
        setTabState: _w3,
        toggleEquipment: _w3a,
        setPlanSwap: _w3b,
        refreshDemoDate: _w4,
        updatePendingOnboarding: _w5,
        recordOnboardingFirstDrink: _w6,
        commitOnboarding: _w7,
        joinInvitedSquad: _w8,
        dismissGettingStarted: _w9,
        deleteAllData: _x,
        activeBanner: _y,
        ...d
      }) => d,
    },
  ),
);

export function isUnder16(dob: Dob | null) {
  const dt = dob && parseDob(dob);
  return dt ? ageOf(dt) < 16 : false;
}

export function userAge(dob: Dob | null): number {
  const dt = dob && parseDob(dob);
  return dt ? ageOf(dt) : 32;
}

export function useTodayLog() {
  const log = useDemo((s) => s.log);
  const k = todayKey();
  return log.filter((l) => l.date === k);
}

export function useCaffeine() {
  return useTodayLog().reduce((a, l) => a + (l.nutrients?.caffeine ?? 0), 0);
}

export function useTodayTotals(): {
  total: Nutrients;
  from4Core: Nutrients;
  waterMl: number;
  plainWaterMl: number;
  canFluid: number;
  targets: DailyTargets;
} {
  const log = useTodayLog();
  const profile = useDemo((s) => s.profile);
  const dob = useDemo((s) => s.dob);
  const isTrainingDay = useDemo((s) => s.isTrainingDay);
  const waterMap = useDemo((s) => s.waterMl);
  const total = sumNutrients(log.map((l) => l.nutrients ?? emptyNutrients()));
  const from4Core = sumNutrients(log.filter((l) => l.kind === "4core").map((l) => l.nutrients ?? emptyNutrients()));
  const plainWaterMl = waterMap[todayKey()] ?? 0;
  const canFluid = canFluidMl(log);
  const waterMl = plainWaterMl + canFluid;
  const targets = computeTargets(profile, userAge(dob), isTrainingDay);
  return { total, from4Core, waterMl, plainWaterMl, canFluid, targets };
}

let hydrated = false;
export function useHydrated() {
  const [ok, setOk] = useState(hydrated);
  useEffect(() => {
    if (hydrated) return;
    Promise.resolve(useDemo.persist.rehydrate()).then(() => {
      useDemo.getState().refreshDemoDate();
      hydrated = true;
      setOk(true);
    });
  }, []);
  return ok;
}


function selfGroupMember(state: Pick<Data, "name" | "game">): CrewMember {
  return { id: "self", name: state.name.split(" ")[0] || "You", initials: state.name.split(" ").map((n) => n[0] ?? "").join("").slice(0,2), weeklyXp: state.game.weeklyXp, activeToday: true, isUser: true };
}
export function groupChatId(id: string): string { return id === "crew-leg-day-legends" ? "chat-leg-day" : `chat-${id}`; }
function groupChat(group: Crew): ChatThread {
  return { id: groupChatId(group.id), kind: "group", title: group.name, initials: group.name.split(" ").map((n) => n[0] ?? "").join("").slice(0,2), participantIds: group.members.map((m) => m.id), messages: [] };
}
function seedLeaderDemo(game: GameState, social: SocialState): GameState {
  const award = social.crews[0]?.leader;
  if (!award) return game;
  let next = game;
  for (let i=4; i>=0; i--) {
    const window = previousLeaderWindow(award.end - i * 2 * 86_400_000 + 1);
    next = recordGroupLeaderBadge(next, { ...award, ...window, id: i === 0 ? award.id : `${award.id}-history-${i}`, seen: i !== 0, xp: i === 0 ? 420 : 310 + i * 15 });
  }
  return next;
}
function upgradeGroups(state: Data): Data {
  const groupCopy = (copy: string) => copy.replace(/Crews/g,"Groups").replace(/crews/g,"groups").replace(/Crew/g,"Group").replace(/crew/g,"group").replace(/squads/g,"groups").replace(/squad chat/g,"group chat").replace(/Squad chat/g,"Group chat").replace(/your 4Core squad/g,"your 4Core groups").replace(/'s squad/g,"'s group");
  state = { ...state, notifications: state.notifications.map((n) => ({ ...n, title: groupCopy(n.title), body: groupCopy(n.body) })), chats: state.chats.map((t) => ({ ...t, title: groupCopy(t.title), messages: t.messages.map((m) => ({ ...m, text: groupCopy(m.text) })) })) };
  if (state.email !== "jake.morgan@icloud.com" || state.game.leaderBadges !== undefined) return state;
  const seeds = seedDemoGroups();
  const old = state.social.crews.filter((g) => g.id !== "crew-cambridge" && !seeds.some((seed) => seed.id === g.id));
  const social = { ...state.social, crews: [...seeds, ...old] };
  const game = seedLeaderDemo(state.game, social);
  return { ...state, social, game, xp: game.xp, notifications: state.notifications.map((n) => ({ ...n, title: n.title.replace(/Crew/g,"Group").replace(/crew/g,"group"), body: n.body.replace(/Crew/g,"Group").replace(/crew/g,"group").replace(/your 4Core squad/g,"your 4Core groups") })), chats: [...state.chats.filter((t) => t.kind !== "group"), ...social.crews.map((g) => ({ ...groupChat(g), messages: state.chats.find((t) => t.id === groupChatId(g.id))?.messages ?? [] }))] };
}
