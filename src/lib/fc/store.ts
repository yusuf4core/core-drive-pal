import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ageOf, parseDob, skuById, thresholds, todayKey, nowTime, type Dob } from "./data";
import { canNutrients, emptyNutrients, nutrientsForItem, sumNutrients, ukFoodById, type FoodItem, type Nutrients } from "./foods";
import { JAKE_PROFILE, computeTargets, type DailyTargets, type UserProfile } from "./goals";
import { seedJakeWorkouts, type ReadinessMetrics, type WorkoutEntry } from "./programmes";
import {
  canDeliverScheduledPush,
  seedInitialNotifications,
  tryWebNotification,
  type AppNotification,
  type NotifPrefs,
  type QuietHours,
} from "./notifications";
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
} from "./game";
import { CAN_FLUID_ML } from "./cores";

export type MealType = "breakfast" | "pre-workout" | "lunch" | "post-workout" | "dinner" | "snacks";
export const MEALS: Array<{ id: MealType; label: string }> = [
  { id: "breakfast", label: "Breakfast" },
  { id: "pre-workout", label: "Pre-workout" },
  { id: "lunch", label: "Lunch" },
  { id: "post-workout", label: "Post-workout" },
  { id: "dinner", label: "Dinner" },
  { id: "snacks", label: "Snacks" },
];

export type LogSource = "scan" | "scan · no pts" | "manual" | "barcode" | "search" | "quick-add" | "recipe" | "queued";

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

type Data = {
  appearance: AppearanceMode;
  xp: number;
  streakDays: number;
  streakLastSecuredDate: string | null;
  game: GameState;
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
  programmeId: string;
  programmeWeek: number;
  workoutLog: WorkoutEntry[];
  readiness: ReadinessMetrics;
  coachMessages: UIMessage[];
  coachFeedback: Record<string, "up" | "down">;
  coachSessionPrefs: { date: string; items: string[] };
  dailyBriefing: DailyBriefing | null;
  scheduledReminders: ScheduledReminder[];
  points: number;
  foundersClaimed: number;
  claimed: number[];
  apps: { apple: boolean; strava: boolean };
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
  offline: boolean;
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
  const ids = ["uk-porridge-oats", "uk-whey-isolate", "uk-banana"];
  const items: SavedMealItem[] = ids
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
  return [{ id: "meal-usual-breakfast", name: "Usual breakfast", items }];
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

export const initialData = (): Data => {
  const today = todayKey();
  const citrus = skuById("citrus-high");
  const game = seedJakeGameState();
  return {
    appearance: "system",
    xp: game.xp,
    streakDays: game.streakDays,
    streakLastSecuredDate: game.streakLastSecuredDate,
    game,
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
    programmeId: "build-upper-lower",
    programmeWeek: 3,
    workoutLog: seedJakeWorkouts(),
    readiness: { sleepHours: 7.6, restingHr: 52, hrvMs: 68, lastLoad: "high" },
    coachMessages: [],
    coachFeedback: {},
    coachSessionPrefs: { date: today, items: [] },
    dailyBriefing: null,
    scheduledReminders: [],
    points: 260,
    foundersClaimed: 212,
    claimed: [],
    apps: { apple: true, strava: false },
    log: [
      foodEntry("seed-oats", today, "06:40", "breakfast", "uk-porridge-oats", 1),
      foodEntry("seed-whey", today, "06:40", "breakfast", "uk-whey-isolate", 1),
      foodEntry("seed-banana", today, "06:40", "breakfast", "uk-banana", 1),
      {
        id: "seed",
        date: today,
        time: "07:10",
        meal: "pre-workout",
        kind: "4core",
        sku: "citrus-high",
        name: citrus.name,
        brand: "4Core",
        servingLabel: "1 can (500ml)",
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
    notif: { fuel: true, training: true, rewards: true, offers: false, weeklyCheckin: true, coach: true },
    quietHours: { enabled: true, start: "22:00", end: "07:00" },
    notifications: seedInitialNotifications(),
    activeBanner: null,
    redeemedOffers: [],
    promoPushTimestamps: [],
    offline: false,
  };
};

export type ScanResult = { pts: number; msg: string; queued?: boolean; unlocked?: number };

type Actions = {
  set: (p: Partial<Data>) => void;
  setAppearance: (mode: AppearanceMode) => void;
  dispatchXp: (event: XpEvent) => number;
  recordCoachAction: (actionId: string, label?: string) => void;
  claimDailyQuestXp: (questId: string, title: string) => void;
  claimWeeklyQuestXp: (questId: string, title: string) => void;
  inviteDemoFriend: (name?: string) => void;
  buyStreakFreeze: () => { ok: boolean; reason?: string };
  repairMissedStreak: () => { ok: boolean; reason?: string };
  claimWalletReward: (id: string) => void;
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
  addWater: (ml: number) => void;
  toggleFavourite: (item: FoodItem) => void;
  saveMeal: (name: string, items: SavedMealItem[]) => void;
  deleteSavedMeal: (id: string) => void;
  logSavedMeal: (mealId: string, mealSlot: MealType) => void;
  logWorkout: (entry: Omit<WorkoutEntry, "id">) => void;
  setProgramme: (programmeId: string, week?: number) => void;
  setCoachMessages: (messages: UIMessage[]) => void;
  clearCoachMessages: () => void;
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
  deleteAllData: () => void;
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

function migrateLogEntry(raw: Record<string, unknown>): LogEntry {
  if (raw["nutrients"] && typeof raw["nutrients"] === "object" && raw["kind"]) {
    return raw as unknown as LogEntry;
  }
  const skuId = typeof raw["sku"] === "string" ? raw["sku"] : "citrus-high";
  const portion = typeof raw["portion"] === "number" ? raw["portion"] : 1;
  const sku = skuById(skuId);
  return {
    id: typeof raw["id"] === "string" ? raw["id"] : uid(),
    date: typeof raw["date"] === "string" ? raw["date"] : todayKey(),
    time: typeof raw["time"] === "string" ? raw["time"] : "07:10",
    meal: "pre-workout",
    kind: "4core",
    sku: skuId,
    name: sku.name,
    brand: "4Core",
    servingLabel: portion < 1 ? "Half can (250ml)" : "1 can (500ml)",
    qty: portion,
    nutrients: canNutrients(skuId, portion),
    source: (typeof raw["source"] === "string" ? raw["source"] : "scan") as LogSource,
    pts: typeof raw["pts"] === "number" ? raw["pts"] : 0,
  };
}

export const useDemo = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...initialData(),
      set: (p) => set(p),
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
        const res = buyFreeze(s.game, s.points);
        if (!res.ok) return { ok: false, ...(res.reason ? { reason: res.reason } : {}) };
        set({ game: res.state, points: res.pointsAfter });
        return { ok: true };
      },
      repairMissedStreak: () => {
        const s = get();
        const res = repairStreak(s.game, s.points);
        if (!res.ok) return { ok: false, ...(res.reason ? { reason: res.reason } : {}) };
        set({
          game: res.state,
          points: res.pointsAfter,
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
          const game = seedJakeGameState();
          return {
            game,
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
          meal: "pre-workout",
          kind: "4core",
          sku: skuId,
          name: sku.name,
          brand: "4Core",
          servingLabel: "1 can (500ml)",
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
      logManual: (skuId, portion, meal = "pre-workout") => {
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
              servingLabel: portion < 1 ? "Half can (250ml)" : "1 can (500ml)",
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
            pts: 0,
          };
          const nextLog = [...s.log, newEntry];
          const nextRecents = recentItem
            ? [recentItem, ...s.recents.filter((r) => r.id !== recentItem.id)].slice(0, 12)
            : s.recents;
          if (entry.kind === "4core") {
            // Can logging never earns XP.
            return { log: nextLog, recents: nextRecents };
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
        set((s) => {
          const wkId = `wk-${uid()}`;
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
        }),
      setProgramme: (programmeId, week) =>
        set((s) => ({
          programmeId,
          programmeWeek: week ?? s.programmeWeek,
        })),
      setCoachMessages: (coachMessages) => set({ coachMessages }),
      clearCoachMessages: () => set({ coachMessages: [] }),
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
      deleteAllData: () => {
        set({
          ...initialData(),
          onboarded: false,
          onboardStep: 0,
          points: 0,
          scans: 0,
          log: [],
          claimed: [],
          waterMl: {},
          workoutLog: [],
          coachMessages: [],
          dailyBriefing: null,
          notifications: [],
          activeBanner: null,
          redeemedOffers: [],
          promoPushTimestamps: [],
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
      version: 9,
      skipHydration: true,
      migrate: (persisted, version) => {
        if (!persisted || typeof persisted !== "object") return initialData();
        const p = persisted as Record<string, unknown>;
        const storedProfile = p["profile"] as Partial<UserProfile> | undefined;
        const hasProfileStats =
          Boolean(storedProfile) &&
          typeof storedProfile?.heightCm === "number" &&
          storedProfile.heightCm > 0 &&
          typeof storedProfile?.weightKg === "number" &&
          storedProfile.weightKg > 0 &&
          Boolean(storedProfile?.goal);
        if (version >= 9 && p["game"] && typeof p["game"] === "object" && p["profile"] && p["workoutLog"] && p["quietHours"]) {
          return persisted as Data;
        }
        const base = initialData();
        const oldLog = Array.isArray(p["log"]) ? (p["log"] as Array<Record<string, unknown>>).map(migrateLogEntry) : base.log;
        const oldNotif = p["notif"] as Record<string, unknown> | undefined;
        const migratedNotif: NotifPrefs =
          oldNotif && typeof oldNotif["fuel"] === "boolean"
            ? (oldNotif as unknown as NotifPrefs)
            : {
                fuel: true,
                training: typeof oldNotif?.["streak"] === "boolean" ? oldNotif["streak"] : true,
                rewards: typeof oldNotif?.["milestones"] === "boolean" ? oldNotif["milestones"] : true,
                offers: false,
                weeklyCheckin: typeof oldNotif?.["checkin"] === "boolean" ? oldNotif["checkin"] : true,
                coach: true,
              };
        return {
          ...base,
          ...(p as Partial<Data>),
          game: (p["game"] && typeof p["game"] === "object") ? (p["game"] as GameState) : base.game,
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
          profile: (p["profile"] as UserProfile | undefined) ?? base.profile,
          profilePersonalised: Boolean(p["profilePersonalised"]) || hasProfileStats,
          isTrainingDay: typeof p["isTrainingDay"] === "boolean" ? p["isTrainingDay"] : base.isTrainingDay,
          programmeId: typeof p["programmeId"] === "string" ? p["programmeId"] : base.programmeId,
          programmeWeek: typeof p["programmeWeek"] === "number" ? p["programmeWeek"] : base.programmeWeek,
          workoutLog: Array.isArray(p["workoutLog"]) ? (p["workoutLog"] as WorkoutEntry[]) : base.workoutLog,
          readiness: (p["readiness"] as ReadinessMetrics | undefined) ?? base.readiness,
          coachMessages: Array.isArray(p["coachMessages"]) ? (p["coachMessages"] as UIMessage[]) : base.coachMessages,
          dailyBriefing: (p["dailyBriefing"] as DailyBriefing | null | undefined) ?? base.dailyBriefing,
          waterMl: (p["waterMl"] as Record<string, number> | undefined) ?? base.waterMl,
          favourites: Array.isArray(p["favourites"]) ? (p["favourites"] as FoodItem[]) : base.favourites,
          recents: Array.isArray(p["recents"]) ? (p["recents"] as FoodItem[]) : base.recents,
          savedMeals: Array.isArray(p["savedMeals"]) ? (p["savedMeals"] as SavedMeal[]) : base.savedMeals,
          weekHistory: Array.isArray(p["weekHistory"]) ? (p["weekHistory"] as DaySummary[]) : base.weekHistory,
          log: oldLog,
        };
      },
      partialize: ({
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
        addWater: _h,
        toggleFavourite: _i,
        saveMeal: _j,
        deleteSavedMeal: _k,
        logSavedMeal: _l,
        logWorkout: _n,
        setProgramme: _o,
        setCoachMessages: _p,
        clearCoachMessages: _q,
        setDailyBriefing: _r,
        claim: _m,
        redeemOffer: _s,
        pushNotification: _t,
        dismissBanner: _u,
        markNotificationRead: _v,
        markAllNotificationsRead: _w,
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
  targets: DailyTargets;
} {
  const log = useTodayLog();
  const profile = useDemo((s) => s.profile);
  const dob = useDemo((s) => s.dob);
  const isTrainingDay = useDemo((s) => s.isTrainingDay);
  const waterMap = useDemo((s) => s.waterMl);
  const total = sumNutrients(log.map((l) => l.nutrients ?? emptyNutrients()));
  const from4Core = sumNutrients(log.filter((l) => l.kind === "4core").map((l) => l.nutrients ?? emptyNutrients()));
  const waterMl = waterMap[todayKey()] ?? 0;
  const targets = computeTargets(profile, userAge(dob), isTrainingDay);
  return { total, from4Core, waterMl, targets };
}

let hydrated = false;
export function useHydrated() {
  const [ok, setOk] = useState(hydrated);
  useEffect(() => {
    if (hydrated) return;
    Promise.resolve(useDemo.persist.rehydrate()).then(() => {
      hydrated = true;
      setOk(true);
    });
  }, []);
  return ok;
}
