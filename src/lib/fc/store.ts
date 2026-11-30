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

type Data = {
  appearance: AppearanceMode;
  xp: number;
  streakDays: number;
  streakLastSecuredDate: string | null;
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
  return {
    appearance: "system",
    xp: 640,
    streakDays: 6,
    streakLastSecuredDate: dateKeyOffset(-1),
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
      securePerfectDay: () =>
        set((s) => {
          const today = todayKey();
          if (s.perfectDayXpDate === today) return s;
          const continuing = s.streakLastSecuredDate === dateKeyOffset(-1);
          return {
            xp: s.xp + 50,
            perfectDayXpDate: today,
            streakLastSecuredDate: today,
            streakDays: continuing ? s.streakDays + 1 : Math.max(1, s.streakDays),
          };
        }),
      dismissPerfectDay: () => set({ perfectDaySeenDate: todayKey() }),
      closeAllCores: () => set({ demoCoresClosedDate: todayKey(), perfectDaySeenDate: null }),
      logRestDay: () =>
        set((s) => {
          const today = todayKey();
          return s.restDaysLogged.includes(today) ? s : { restDaysLogged: [...s.restDaysLogged, today] };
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
      reset: () => set({ ...initialData(), points: 0, scans: 0, log: [], claimed: [], waterMl: {} }),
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
          const nextRecents = recentItem
            ? [recentItem, ...s.recents.filter((r) => r.id !== recentItem.id)].slice(0, 12)
            : s.recents;
          return {
            log: [
              ...s.log,
              {
                ...entry,
                id: uid(),
                date: todayKey(),
                time: entry.time ?? nowTime(),
                pts: 0,
              },
            ],
            recents: nextRecents,
          };
        }),
      deleteLog: (id) => set((s) => ({ log: s.log.filter((l) => l.id !== id) })),
      addWater: (ml) =>
        set((s) => {
          const k = todayKey();
          const cur = s.waterMl[k] ?? 0;
          return { waterMl: { ...s.waterMl, [k]: Math.max(0, cur + ml) } };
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
        set((s) => ({
          workoutLog: [...s.workoutLog, { ...entry, id: `wk-${uid()}` }],
          isTrainingDay: true,
          readiness: { ...s.readiness, lastLoad: "high" },
        })),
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
      version: 8,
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
        if (version >= 8 && p["profile"] && p["workoutLog"] && p["quietHours"] && typeof p["profilePersonalised"] === "boolean" && typeof p["usualTrainingTime"] === "string" && typeof p["xp"] === "number") {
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
