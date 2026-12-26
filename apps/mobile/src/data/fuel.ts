// Fuel data on the phone: food, water, saved meals and foods, sleep, and the day's 4 Cores worked out from them.
// Every write goes through packages/api (which runs game-sync), updates the cache first so the screen moves at once,
// and waits offline: paused writes are saved with the cache and replay when the phone is back online.
import { t } from "@/lib/i18n";
import {
  addFoodLogs,
  addWater,
  listFoodLogs,
  deleteFoodLog,
  deleteSavedMeal,
  deleteWater,
  listRecentFoodLogs,
  listSavedFoods,
  listSavedMeals,
  listSleep,
  listWater,
  saveDailyProgress,
  saveFood,
  saveMeal,
  saveSleep,
  updateFoodLog,
  watchReadiness,
  type Profile,
  type SavedPlan,
  type Tables,
} from "@4core/api";
import { waterTotalMl } from "@4core/core/cores";
import { localDateKey } from "@4core/core/data";
import type { FoodItem } from "@4core/core/foods";
import { liveCores, liveCoresLoading, previousDay, type LiveCores } from "@4core/core/fuel";
import type { ClearOfRows } from "@4core/core/display";
import { offersUndo } from "@4core/core/keep-streak";
import { unseenRemoval, unseenRepeat, type LastQuickAdd, type LastRemoval } from "@4core/core/repeat-tap";
import { joinRemovalRun, removedRunMessage, rowsToRestore, type RemovalRun } from "@4core/core/water-removals";
import { fuelKeys, fuelTakeBacks } from "./fuel-optimistic";
import { saveOrSay } from "@/lib/save-or-say";
import { ageOn, userProfileFromRow } from "@4core/core/game-replay";
import type { LogEntry, SavedMeal } from "@4core/core/log";
import { isTrainingDay, weekRange } from "@4core/core/next-up";
import { afterLog, canChange, dayView, loadFailed, recentCovers, removedFrom, stampAddedLater } from "@4core/core/fuel-past-day";
import { listDailyProgress, listWorkouts } from "@4core/api";
import { FEATURES } from "@/lib/features";
import { writeAllowed } from "@/lib/fuel-day";
import type { WorkoutEntry } from "@4core/core/programmes";
import { closesPerformance, entryCredit, performanceShare } from "@4core/core/workout-credit";
import { dayActivityKcal, dayImportedKcal } from "@4core/core/activities";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useCallback, useMemo } from "react";
import { showFoodLogged } from "@/lib/food-placement";
import { settingsKey, useSettings } from "./settings";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { useFormat } from "@/lib/units";
import { db } from "@/lib/supabase";
import { useToast, type ToastMeasure } from "@/ui";
import { queryKeys, useActivePlan, useDailyProgress, useProfile, useWeekWorkouts } from "./queries";
import { crumbSave } from "@/lib/breadcrumbs";
import { currentPrefs, currentWeekSetting, useUnits } from "@/lib/prefs";
import type { LiquidUnit } from "@4core/core/units";
import { track } from "@/lib/analytics";
import type { PageNow } from "@/lib/page-scroll";

/** Recents and copy menus look back this far. */
export const FOOD_DAYS = 15;

/**
 * The one line for a glass of water that did not save, wherever it was added: + Log, Fuel's water card, Today's Getting
 * started card. True whatever the cause, which is not always the connection.
 */
export const waterNotAdded = () => t("errors:data.fuel.couldNotTryAgain", { what: t("screens:data.fuel.addWater") });

type WaterRow = Tables<"water_logs">;
type SleepRow = Tables<"sleep_logs">;
type OwnFood = { id: string; food: FoodItem & { basedOn?: string } };

export { fuelKeys };

const useUid = () => useAuth().session?.user.id ?? null;

// ---------------------------------------------------------------- Reads

export function useFoodLog() {
  const uid = useUid();
  return useQuery({
    queryKey: fuelKeys.food(uid ?? "-"),
    queryFn: () => listRecentFoodLogs(db, previousDay(localDateKey(), FOOD_DAYS)),
    enabled: uid !== null,
  });
}

export function useWater(day = localDateKey()) {
  const uid = useUid();
  return useQuery({ queryKey: fuelKeys.water(uid ?? "-", day), queryFn: () => listWater(db, day), enabled: uid !== null });
}

export function useSavedMeals() {
  const uid = useUid();
  return useQuery({ queryKey: fuelKeys.savedMeals(uid ?? "-"), queryFn: () => listSavedMeals(db), enabled: uid !== null });
}

export function useSavedFoods() {
  const uid = useUid();
  return useQuery({ queryKey: fuelKeys.savedFoods(uid ?? "-"), queryFn: () => listSavedFoods(db), enabled: uid !== null });
}

/** Readiness from a connected watch's resting heart rate and HRV, or null without one. */
export function useWatchReadiness(day = localDateKey()) {
  const uid = useUid();
  return useQuery({ queryKey: fuelKeys.watchReadiness(uid ?? "-", day), queryFn: () => watchReadiness(db, day), enabled: uid !== null, staleTime: 5 * 60_000 });
}

export function useSleep(day = localDateKey()) {
  const uid = useUid();
  return useQuery({ queryKey: fuelKeys.sleep(uid ?? "-", day), queryFn: async () => (await listSleep(db, day, day))[0] ?? null, enabled: uid !== null });
}

type CoreSources = {
  profile: Profile | undefined;
  food: LogEntry[] | undefined;
  water: WaterRow[] | undefined;
  plan: SavedPlan | null | undefined;
  workouts: WorkoutEntry[] | undefined;
  sleep: SleepRow | null | undefined;
  daily: Tables<"daily_progress"> | null | undefined;
  watchReadiness: number | null | undefined;
  burnBack: boolean | undefined;
  /** The member's water unit, from usePrefs while rendering, so a change in Units redraws the Hydration line. */
  liquidUnit: LiquidUnit;
};

/** `at`: the moment the day is worked out for. Now for today; midday of the day for an earlier one (Fuel past day). */
function coresFrom(s: CoreSources, day: string, at?: Date): LiveCores | null {
  if (!s.profile) return null;
  const sleepHours = s.sleep ? s.sleep.duration_min / 60 : null;
  return liveCores({
    profile: userProfileFromRow(s.profile),
    age: ageOn(s.profile.date_of_birth, at ? at.getTime() : Date.now()),
    entries: (s.food ?? []).filter((e) => e.date === day),
    waterMl: waterTotalMl(s.water ?? []),
    trainingDay: s.plan ? isTrainingDay(s.plan.programme, at ?? new Date(), s.workouts ?? [], currentWeekSetting()) : false,
    // Performance closes once a workout today has at least half its planned working sets. A GPS session short of the
    // plan session counts in part.
    workoutLoggedToday: (s.workouts ?? []).some((w) => w.date === day && closesPerformance(w)),
    performanceShare: Math.max(0, ...(s.workouts ?? []).filter((w) => w.date === day).map((w) => performanceShare(entryCredit(w)))),
    sleep: sleepHours !== null ? { hours: sleepHours, quality: s.sleep?.quality ?? null } : null,
    fallbackRecovery: Number(s.daily?.recovery_pct ?? 0),
    watchReadiness: s.watchReadiness ?? null,
    // Connected apps and watches: only with the Nutrition switch on (and never under 18, in core).
    addImported: s.burnBack === true,
    importedKcal: dayImportedKcal((s.workouts ?? []).filter((w) => w.date === day)),
    activityKcal: dayActivityKcal((s.workouts ?? []).filter((w) => w.date === day), s.profile.goal),
    // The Hydration line in the member's water unit, as every other water amount (water-units.ts in core).
    liquidUnit: s.liquidUnit,
  });
}

/** Today's 4 Cores and targets from what is in the cache, so they move the moment something is logged. */
export function useTodayCores() {
  const day = localDateKey();
  const profile = useProfile();
  const food = useFoodLog();
  const water = useWater(day);
  const plan = useActivePlan();
  const workouts = useWeekWorkouts();
  const sleep = useSleep(day);
  const daily = useDailyProgress(day);
  const watch = useWatchReadiness(day);
  const settings = useSettings();
  const liquidUnit = useUnits().liquid;
  const cores = coresFrom({ profile: profile.data, food: food.data, water: water.data, plan: plan.data, workouts: workouts.data, sleep: sleep.data, daily: daily.data, watchReadiness: watch.data, burnBack: settings.data?.burn_back, liquidUnit }, day);
  const refetch = () => Promise.allSettled([profile.refetch(), food.refetch(), water.refetch(), plan.refetch(), workouts.refetch(), sleep.refetch(), daily.refetch(), watch.refetch()]);
  // Loading until the plan and week's workouts are known too: they set today's targets, so no figure jumps (liveCoresLoading).
  return { cores, loading: liveCoresLoading({ profile: profile.isPending, food: food.isPending, water: water.isPending, plan: plan.isPending, workouts: workouts.isPending }), refetch };
}

/** The most rows listRecentFoodLogs returns (its default), so Fuel past day knows when the recent list was cut short. */
const RECENT_FOOD_ROWS = 300;
/** Earlier days change only through the member's own writes, which refresh them, so a day once read is kept a while. */
const PAST_DAY_STALE_MS = 5 * 60_000;

/**
 * Food on one day (Fuel past day). A day the recent food list holds in full comes from it, so a change shows at once;
 * any other day (older, or the oldest day of a list cut short at RECENT_FOOD_ROWS) is read on its own, once.
 * `log` is the whole recent list, for copying from the day before.
 */
export function useDayFood(day: string, today: string) {
  const uid = useUid();
  const recent = useFoodLog();
  const covered = recent.data !== undefined && recentCovers(day, today, { days: FOOD_DAYS, limit: RECENT_FOOD_ROWS, dates: recent.data.map((e) => e.date) });
  const own = useQuery({ queryKey: [uid ?? "-", "fuel", "food-day", day] as const, queryFn: () => listFoodLogs(db, day, day), enabled: uid !== null && recent.data !== undefined && !covered, staleTime: PAST_DAY_STALE_MS });
  const source = covered ? recent : own;
  const entries = covered ? (recent.data ?? []).filter((e) => e.date === day) : (own.data ?? []);
  // Loading until the day is known: the recent list first, then the day's own read when it is needed.
  // Failed only with nothing to show: a refresh that fails over a day already read keeps showing it (loadFailed).
  const isPending = recent.isPending || (!covered && own.isPending);
  return { entries, log: recent.data ?? [], isPending, isError: loadFailed(recent) || (!covered && loadFailed(own)), refetch: source.refetch };
}

/**
 * One day's targets and 4 Cores (Fuel past day): the member's details as they are now, that day's plan day and logs.
 * Targets need only the profile, plan, workouts and settings. Sleep, the saved row and the watch feed Recovery, so they
 * are read only for a day whose row can be saved again (today and yesterday): an older day costs its food, water and
 * week of workouts, each read once and kept while stepping back and forth.
 */
export function useDayCores(day: string, today: string) {
  const uid = useUid();
  const view = dayView(day, today);
  const [y = 1970, m = 1, d = 1] = day.split("-").map(Number);
  const at = view.today ? undefined : new Date(y, m - 1, d, 12);
  const stale = view.today ? {} : { staleTime: PAST_DAY_STALE_MS };
  const on = uid !== null;
  const key = uid ?? "-";
  const profile = useProfile();
  const food = useDayFood(day, today);
  const water = useQuery({ queryKey: fuelKeys.water(key, day), queryFn: () => listWater(db, day), enabled: on, ...stale });
  const plan = useActivePlan();
  const range = weekRange(at ?? new Date(), currentWeekSetting());
  const workouts = useQuery({ queryKey: queryKeys.workouts(key, range.from, range.to), queryFn: () => listWorkouts(db, range.from, range.to), enabled: on, ...stale });
  const sleep = useQuery({ queryKey: fuelKeys.sleep(key, day), queryFn: async () => (await listSleep(db, day, day))[0] ?? null, enabled: on && view.recovery, ...stale });
  const daily = useQuery({ queryKey: queryKeys.dailyProgress(key, day), queryFn: async () => (await listDailyProgress(db, day, day))[0] ?? null, enabled: on && view.recovery, ...stale });
  const watch = useQuery({ queryKey: fuelKeys.watchReadiness(key, day), queryFn: () => watchReadiness(db, day), enabled: on && view.recovery, staleTime: 5 * 60_000 });
  const settings = useSettings();
  // The member's liquid unit, as useTodayCores, so the Hydration line reads as Fuel's water card does.
  const liquidUnit = useUnits().liquid;
  const cores = coresFrom({ profile: profile.data, food: food.entries, water: water.data, plan: plan.data, workouts: workouts.data, sleep: sleep.data, daily: daily.data, watchReadiness: watch.data, burnBack: settings.data?.burn_back, liquidUnit }, day, at);
  const refetch = () => Promise.allSettled([profile.refetch(), food.refetch(), water.refetch(), plan.refetch(), workouts.refetch(), ...(view.recovery ? [sleep.refetch(), daily.refetch(), watch.refetch()] : [])]);
  return { cores, water, loading: profile.isPending || food.isPending || water.isPending, isError: food.isError || loadFailed(water), refetch };
}

// ---------------------------------------------------------------- Writes

/**
 * Saves an earlier day's 4 Cores row after a change to it (Fuel past day: yesterday only), as main saves today's: the
 * same inputs and rules, worked out for that day (age on the day, its plan day, workouts, sleep and water). The weekly
 * recap, Wrapped and the workout share card read these rows.
 */
async function refreshDayProgress(client: QueryClient, uid: string, day: string) {
  const [y = 1970, m = 1, d = 1] = day.split("-").map(Number);
  const at = new Date(y, m - 1, d, 12);
  const { from, to } = weekRange(at, currentWeekSetting());
  const read = <T,>(queryKey: readonly unknown[], queryFn: () => Promise<T>) => client.fetchQuery({ queryKey, queryFn, staleTime: 30_000 });
  try {
    const [food, water, sleep, daily, watch, workouts] = await Promise.all([
      // The day's own food, read whole: the recent list may be cut short at its row limit.
      read([uid, "fuel", "food-day", day], () => listFoodLogs(db, day, day)),
      read(fuelKeys.water(uid, day), () => listWater(db, day)),
      read(fuelKeys.sleep(uid, day), async () => (await listSleep(db, day, day))[0] ?? null),
      read(queryKeys.dailyProgress(uid, day), async () => (await listDailyProgress(db, day, day))[0] ?? null),
      read(fuelKeys.watchReadiness(uid, day), () => watchReadiness(db, day)),
      read(queryKeys.workouts(uid, from, to), () => listWorkouts(db, from, to)),
    ]);
    const cores = coresFrom(
      {
        profile: client.getQueryData(queryKeys.profile(uid)),
        food,
        water,
        plan: client.getQueryData(queryKeys.activePlan(uid)),
        workouts,
        sleep,
        daily,
        watchReadiness: watch,
        burnBack: client.getQueryData<{ burn_back?: boolean }>(settingsKey(uid))?.burn_back,
        // As refreshTodayProgress.
        liquidUnit: currentPrefs().units.liquid,
      },
      day,
      at,
    );
    if (!cores) return;
    const row = await saveDailyProgress(db, day, cores);
    client.setQueryData(queryKeys.dailyProgress(uid, day), row);
  } catch {
    // As for today's row: a record for history, worked out live on screen, so a failed save changes nothing there.
  }
}

type AddFoodVars = { uid: string; entries: LogEntry[]; ownFoods?: OwnFood[] };
type EntryVars = { uid: string; entry: LogEntry };
/** `restore`: an Undo putting a removed entry back, which keeps the time it was first logged. */
type WaterVars = { uid: string; row: WaterRow; restore?: boolean };
type MealVars = { uid: string; meal: SavedMeal };
type SleepVars = { uid: string; day: string; minutes: number; quality: number | null };

/** Food adds and removes run in order, so an Undo straight after a log never lands before the log it removes. */
const FOOD_SCOPE = { id: "food-log" };

const K = {
  addFood: ["fuel", "add-food"],
  updateFood: ["fuel", "update-food"],
  deleteFood: ["fuel", "delete-food"],
  addWater: ["fuel", "add-water"],
  deleteWater: ["fuel", "delete-water"],
  saveMeal: ["fuel", "save-meal"],
  deleteMeal: ["fuel", "delete-meal"],
  sleep: ["fuel", "sleep"],
} as const;

const upsertById = <T extends { id: string }>(list: T[] | undefined, items: T[]) => [...(list ?? []).filter((x) => !items.some((i) => i.id === x.id)), ...items];
const withoutId = <T extends { id: string }>(list: T[] | undefined, id: string) => (list ?? []).filter((x) => x.id !== id);

/**
 * After a write: refresh what the server worked out (game state, streak) and save today's 4 Cores row. Getting started
 * is refreshed too, so its first glass of water goes once any glass is logged (on Fuel, + Log or Today). With Fuel past
 * day on, `day` (the day written to) narrows the refresh to what the write changed, so days already read stay as they
 * are, and a change to yesterday saves yesterday's row too.
 */
async function afterWrite(client: QueryClient, uid: string, day?: string) {
  const today = localDateKey();
  // Only a write to an earlier day takes the narrow refresh. Any other write (today's food, water, sleep) refreshes
  // everything main refreshes, the metrics screen's days included.
  if (FEATURES.fuelPastDay && day && day !== today) {
    await Promise.allSettled([
      client.invalidateQueries({ queryKey: fuelKeys.food(uid) }),
      client.invalidateQueries({ queryKey: fuelKeys.savedFoods(uid) }),
      client.invalidateQueries({ queryKey: fuelKeys.water(uid, day) }),
      client.invalidateQueries({ queryKey: fuelKeys.sleep(uid, day) }),
      client.invalidateQueries({ queryKey: [uid, "fuel", "food-day", day] }),
      client.invalidateQueries({ queryKey: [uid, "fuel", "metric-days"] }),
      client.invalidateQueries({ queryKey: queryKeys.gameState(uid) }),
      client.invalidateQueries({ queryKey: ["getting-started", uid] }),
    ]);
    await refreshTodayProgress(client, uid);
    if (canChange(day, today)) await refreshDayProgress(client, uid, day);
    return;
  }
  await Promise.allSettled([
    client.invalidateQueries({ queryKey: [uid, "fuel"] }),
    client.invalidateQueries({ queryKey: queryKeys.gameState(uid) }),
    client.invalidateQueries({ queryKey: ["getting-started", uid] }),
  ]);
  await refreshTodayProgress(client, uid);
}

/** Saves today's 4 Cores row from what is in the cache. Fuel and Train writes both call it. */
export async function refreshTodayProgress(client: QueryClient, uid: string) {
  const day = localDateKey();
  const cores = coresFrom(
    {
      profile: client.getQueryData(queryKeys.profile(uid)),
      food: client.getQueryData(fuelKeys.food(uid)),
      water: client.getQueryData(fuelKeys.water(uid, day)),
      plan: client.getQueryData(queryKeys.activePlan(uid)),
      workouts: client.getQueriesData<WorkoutEntry[]>({ queryKey: [uid, "workouts"] })[0]?.[1],
      sleep: client.getQueryData(fuelKeys.sleep(uid, day)),
      daily: client.getQueryData(queryKeys.dailyProgress(uid, day)),
      watchReadiness: client.getQueryData(fuelKeys.watchReadiness(uid, day)),
      burnBack: client.getQueryData<{ burn_back?: boolean }>(settingsKey(uid))?.burn_back,
      liquidUnit: currentPrefs().units.liquid,
    },
    day,
  );
  if (!cores) return;
  try {
    const row = await saveDailyProgress(db, day, cores);
    client.setQueryData(queryKeys.dailyProgress(uid, day), row);
  } catch {
    // The row is a record for history. Today works it out live, so a failed save changes nothing on screen.
  }
}

/**
 * Registers every Fuel write by key. Called once when the query client is made, before the saved cache is restored,
 * so writes queued offline in an earlier session know how to run when they replay.
 */
export function registerFuelMutations(client: QueryClient) {
  const settle = (uid: string, day?: string) => void afterWrite(client, uid, day);

  // What each log write shows at once, and its take-back when the save fails (fuel-optimistic.ts).
  const shown = fuelTakeBacks(client);

  client.setMutationDefaults(K.addFood, {
    scope: FOOD_SCOPE,
    mutationFn: async ({ entries, ownFoods }: AddFoodVars) => {
      for (const own of ownFoods ?? []) await saveFood(db, own.food, { id: own.id });
      return addFoodLogs(db, entries);
    },
    ...shown.addFood,
    onSettled: (_d, _e, { uid, entries }: AddFoodVars) => settle(uid, entries[0]?.date),
  });
  client.setMutationDefaults(K.updateFood, {
    mutationFn: ({ entry }: EntryVars) => updateFoodLog(db, entry),
    ...shown.updateFood,
    onSettled: (_d, _e, { uid, entry }: EntryVars) => settle(uid, entry.date),
  });
  client.setMutationDefaults(K.deleteFood, {
    scope: FOOD_SCOPE,
    mutationFn: ({ entry }: EntryVars) => deleteFoodLog(db, entry.id),
    ...shown.deleteFood,
    onSettled: (_d, _e, { uid, entry }: EntryVars) => settle(uid, entry.date),
  });
  client.setMutationDefaults(K.addWater, {
    mutationFn: ({ row, restore }: WaterVars) => addWater(db, row.logged_on, row.amount_ml, { id: row.id, ...(restore ? { loggedAt: row.logged_at } : {}) }),
    ...shown.addWater,
    onSettled: (_d, _e, { uid, row }: WaterVars) => settle(uid, row.logged_on),
  });
  client.setMutationDefaults(K.deleteWater, {
    mutationFn: ({ row }: WaterVars) => deleteWater(db, row.id),
    ...shown.deleteWater,
    onSettled: (_d, _e, { uid, row }: WaterVars) => settle(uid, row.logged_on),
  });
  client.setMutationDefaults(K.saveMeal, {
    mutationFn: ({ meal }: MealVars) => saveMeal(db, meal),
    onMutate: async ({ uid, meal }: MealVars) => {
      await client.cancelQueries({ queryKey: fuelKeys.savedMeals(uid) });
      client.setQueryData<SavedMeal[]>(fuelKeys.savedMeals(uid), (old) => [meal, ...withoutId(old, meal.id)]);
    },
    onSettled: (_d, _e, { uid }: MealVars) => void client.invalidateQueries({ queryKey: fuelKeys.savedMeals(uid) }),
  });
  client.setMutationDefaults(K.deleteMeal, {
    mutationFn: ({ meal }: MealVars) => deleteSavedMeal(db, meal.id),
    onMutate: async ({ uid, meal }: MealVars) => {
      await client.cancelQueries({ queryKey: fuelKeys.savedMeals(uid) });
      client.setQueryData<SavedMeal[]>(fuelKeys.savedMeals(uid), (old) => withoutId(old, meal.id));
    },
    onSettled: (_d, _e, { uid }: MealVars) => void client.invalidateQueries({ queryKey: fuelKeys.savedMeals(uid) }),
  });
  client.setMutationDefaults(K.sleep, {
    mutationFn: ({ day, minutes, quality }: SleepVars) => saveSleep(db, { slept_on: day, duration_min: minutes, quality }),
    onMutate: async ({ uid, day, minutes, quality }: SleepVars) => {
      const now = new Date().toISOString();
      const old = client.getQueryData<SleepRow | null>(fuelKeys.sleep(uid, day));
      client.setQueryData<SleepRow>(fuelKeys.sleep(uid, day), {
        id: old?.id ?? randomUUID(), user_id: uid, slept_on: day, duration_min: minutes, quality, bedtime: null, wake_time: null, resting_hr: null, hrv_ms: null, source: "manual", created_at: old?.created_at ?? now, updated_at: now,
      });
    },
    onSettled: (_d, _e, { uid, day }: SleepVars) => settle(uid, day),
  });
}

/** The last Glass, Bottle or Custom add, for unseenRepeat: one for the app, whichever screen added it. */
let lastWaterAdd: LastQuickAdd | null = null;
/** The last water entry removed, for unseenRemoval: one for the app, whichever screen removed it. */
let lastWaterRemoval: LastRemoval | null = null;
/** The water entries removed while the last Removed message showed (`showing` until that message goes), for its Undo. */
let waterRemovalRun: { run: RemovalRun<WaterRow> | null; showing: boolean } = { run: null, showing: false };

// Fuel past day: every write that carries a day is checked again when it is made (writeAllowed: always yes with the
// feature off), so midnight passing with a screen or sheet open never writes to a day that can no longer be changed.
const ok = (...days: string[]) => days.every((d) => writeAllowed(d));
// Fuel past day: the toast after a removal from an earlier day names the day. Null for today, and with the flag off.
const removedFromDay = (day: string, amount?: string) => (FEATURES.fuelPastDay ? removedFrom(day, localDateKey(), amount) : null);

/** The Fuel writes, with haptics, toasts and Undo. Each returns at once: the cache moves first. */
export function useFuelActions() {
  const uid = useUid() ?? "-";
  const toast = useToast();
  const fmt = useFormat();
  const queryClient = useQueryClient();
  // The actions are memoised on each write's mutateAsync, which is the same function for as long as the screen is open,
  // while the whole result is a new object on every draw. Before, the actions were new on every draw, so Fuel drew
  // every meal row again whenever anything on it changed.
  const addFood = useMutation<LogEntry[], Error, AddFoodVars>({ mutationKey: K.addFood });
  const updateFood = useMutation<LogEntry, Error, EntryVars>({ mutationKey: K.updateFood });
  const deleteFood = useMutation<void, Error, EntryVars>({ mutationKey: K.deleteFood });
  const addWaterM = useMutation<WaterRow, Error, WaterVars>({ mutationKey: K.addWater });
  const deleteWaterM = useMutation<void, Error, WaterVars>({ mutationKey: K.deleteWater });
  const saveMealM = useMutation<SavedMeal, Error, MealVars>({ mutationKey: K.saveMeal });
  const deleteMealM = useMutation<void, Error, MealVars>({ mutationKey: K.deleteMeal });
  const sleepM = useMutation<SleepRow, Error, SleepVars>({ mutationKey: K.sleep });
  // Every write goes through saveOrSay: its error shows even when the sheet that saved it has closed (lib/save-or-say.ts).
  const say = useCallback((what: string) => () => toast(t("errors:data.fuel.couldNotTryAgain", { what }), "error"), [toast]);

  // The same actions until one of these changes, so a screen that passes them to its rows does not draw every row again.
  return useMemo(() => ({
    /**
     * With `logged`, says it in a toast with Undo, which removes exactly these entries through deleteFoodLog (game-sync
     * runs again). A food saved as the member's own on the way stays in their foods: it is not a log.
     * Fuel past day: refused (false) when a day can no longer be changed; Undo only while the day can be changed, and
     * checked again on the tap (afterLog in core).
     */
    logFood: (entries: LogEntry[], ownFoods: OwnFood[] = [], logged?: string) => {
      const days = [...new Set(entries.map((e) => e.date))];
      if (!ok(...days)) return false;
      crumbSave(t("screens:data.fuel.foodX", { entries: entries.length }));
      // Fuel past day: food added to an earlier day carries the moment it was added, as its saved row will, so it shows
      // with no clock time from the start (stampAddedLater in core). Never saved: the row's own created_at is used.
      if (FEATURES.fuelPastDay) entries = stampAddedLater(entries, localDateKey(), new Date().toISOString());
      saveOrSay(addFood.mutateAsync, { uid, entries, ownFoods }, say(t("screens:data.fuel.saveThat")));
      if (entries.length > 0) void track("log_food");
      haptic.success();
      // Shown as the log sheets close, so Undo gets the longer window. No haptic on Undo, as for water.
      const today = localDateKey();
      if (logged && entries.length > 0 && offersUndo({ kind: "food" }) && days.every((d) => afterLog(d, today, FEATURES.fuelPastDay).undo)) {
        // On Fuel it keeps clear of the meal the food went to and what a member taps next (lib/food-placement.ts).
        const meals = [...new Set(entries.map((e) => e.meal))];
        showFoodLogged(meals.length === 1 ? meals[0] : undefined, days, (clearOf) =>
          toast(logged, "default", { afterSheet: true, action: { label: t("screens:data.fuel.undo"), onPress: () => { if (!ok(...days)) return; for (const entry of entries) saveOrSay(deleteFood.mutateAsync, { uid, entry }, say(t("screens:data.fuel.undoThat"))); } }, ...(clearOf ? { clearOf } : {}) }),
        );
      } else if (logged) toast(logged);
      return true;
    },
    updateFood: (entry: LogEntry) => {
      if (!ok(entry.date)) return false;
      crumbSave(t("screens:data.fuel.foodEdit"));
      saveOrSay(updateFood.mutateAsync, { uid, entry }, say(t("screens:data.fuel.saveThatChange")));
      haptic.success();
      return true;
    },
    removeFood: (entry: LogEntry) => {
      if (!ok(entry.date)) return false;
      saveOrSay(deleteFood.mutateAsync, { uid, entry }, say(t("screens:data.fuel.removeThat")));
      haptic.warning();
      toast(removedFromDay(entry.date) ?? t("screens:data.fuel.removedFromFuel"), "default", { action: { label: t("screens:data.fuel.undo"), onPress: () => ok(entry.date) && saveOrSay(addFood.mutateAsync, { uid, entries: [entry] }, say(t("screens:data.fuel.restoreThat"))) } });
      return true;
    },
    /**
     * `day`: the day it counts for (Fuel past day); today when left out. `clearOf`: the window edges of the buttons
     * tapped, which its toast keeps clear of, so a quick second tap lands. `tapAt`: when the button was tapped
     * (tapMoment in core), so a second tap on the same amount made before this one's result showed adds nothing more
     * (unseenRepeat in core); false then, as nothing was added.
     */
    addWater: (ml: number, day?: string, clearOf?: { top: number; bottom: number }, tapAt?: number) => {
      if (day !== undefined && !ok(day)) return false;
      const key = `${day ?? localDateKey()}:${Math.round(ml)}`;
      if (unseenRepeat(lastWaterAdd, { key, at: tapAt ?? performance.now() })) return false;
      crumbSave("water");
      const now = new Date().toISOString();
      const row: WaterRow = { id: randomUUID(), user_id: uid, logged_on: day ?? localDateKey(), logged_at: now, amount_ml: Math.round(ml), created_at: now, updated_at: now };
      // Getting started's first glass goes at once, so it cannot be tapped for a second glass while this one saves.
      // A failed save is put right by the refetch after it (afterWrite).
      queryClient.setQueryData<{ waterLogged: boolean }>(["getting-started", uid], (old) => (old ? { ...old, waterLogged: true } : old));
      saveOrSay(addWaterM.mutateAsync, { uid, row }, () => toast(waterNotAdded(), "error"));
      void track("log_water");
      haptic.tap();
      toast(t("screens:data.fuel.addedWater", { amount: fmt.water(row.amount_ml) }), "default", { ...(clearOf ? { clearOf } : {}), action: { label: t("screens:data.fuel.undo"), onPress: () => ok(row.logged_on) && saveOrSay(deleteWaterM.mutateAsync, { uid, row }, say(t("screens:data.fuel.undoThat"))) } });
      // The entry, the total and the message are drawn from here, in the next frame.
      lastWaterAdd = { key, shownAt: performance.now() };
      return true;
    },
    /**
     * `clearOf`: the water chips on screen and the total, which its toast keeps clear of (toastBottomAmongRows), so the
     * next entry tapped is removed, never undone. As a function, measured once the entry has gone and the screen has
     * settled (ToastMeasure). `tapAt`: when the entry was touched (tapMoment in core). A tap made before the last
     * removal's result could be seen, on an entry that removal may have moved (`position`, the entry's place in the
     * list as drawn: one after the removed entry, or not known), was aimed at the entry that has gone, not the one that
     * slid into its place, so it removes nothing (unseenRemoval in core): the lightest tick says the tap was felt, as
     * for a press the logger swallows, and false. An entry before the removed one goes at once while the list of
     * entries is as tall as it was (`listHeight`, measured by the screen): a list a row shorter can scroll the page
     * back and move every entry. `page`: the page as its scroll view last said (lib/page-scroll.ts): a list a row
     * shorter scrolls it back only when it had less room below than that, and then a tap waits until it has stopped
     * and been seen. Removals by the same member while a Removed message is showing share one message,
     * whose Undo puts every one back (joinRemovalRun in core).
     */
    removeWater: (row: WaterRow, clearOf?: ClearOfRows | ToastMeasure, tapAt?: number, position?: number, listHeight?: number | null, page?: PageNow) => {
      if (!ok(row.logged_on)) return false;
      const at = tapAt ?? performance.now();
      if (unseenRemoval(lastWaterRemoval, at, position, listHeight, page?.scrolledAt)) {
        haptic.selection();
        return false;
      }
      const removal: LastRemoval = { tappedAt: at, shownAt: typeof clearOf === "function" ? null : performance.now(), position: position ?? null, listHeight: listHeight ?? null, roomBelow: page?.roomBelow ?? null };
      lastWaterRemoval = removal;
      // Its result is drawn once the Removed message is last measured: the entry gone and the screen settled.
      if (typeof clearOf === "function") {
        const measure = clearOf;
        clearOf = () => {
          const edges = measure();
          if (edges !== false) removal.shownAt = performance.now();
          return edges;
        };
      }
      saveOrSay(deleteWaterM.mutateAsync, { uid, row }, say(t("screens:data.fuel.removeThat")));
      haptic.warning();
      // One message for every removal made while the last Removed message still shows; its Undo restores them all,
      // each as its own write with its own time, as one Undo at a time would.
      const member = uid === "-" ? null : uid;
      const run = joinRemovalRun(waterRemovalRun.run, waterRemovalRun.showing, member, row.logged_on, row);
      const shown = { run, showing: true };
      waterRemovalRun = shown;
      const single = removedFromDay(row.logged_on, fmt.water(row.amount_ml)) ?? t("screens:data.fuel.removedWater", { amount: fmt.water(row.amount_ml) });
      const message = removedRunMessage(run.rows.length, single, run.day, localDateKey(), FEATURES.fuelPastDay);
      const restoreAll = () => {
        for (const row of rowsToRestore(run, member)) void (ok(row.logged_on) && saveOrSay(addWaterM.mutateAsync, { uid, row, restore: true }, say(t("screens:data.fuel.restoreThat"))));
      };
      toast(message, "default", { ...(clearOf ? { clearOf } : {}), action: { label: t("screens:data.fuel.undo"), onPress: restoreAll }, onEnd: () => { shown.showing = false; } });
      return true;
    },
    /** Saves a food as the member's own (such as a manual entry for an unknown barcode) and returns its FoodItem. */
    saveOwnFood: (food: FoodItem & { basedOn?: string }): FoodItem => {
      const id = randomUUID();
      saveOrSay(addFood.mutateAsync, { uid, entries: [], ownFoods: [{ id, food }] }, say(t("screens:data.fuel.saveThatFood")));
      queryClient.setQueryData<FoodItem[]>(fuelKeys.savedFoods(uid), (old) => [...(old ?? []), { ...food, id: `saved:${id}` }]);
      return { ...food, id: `saved:${id}` };
    },
    saveMeal: (meal: Omit<SavedMeal, "id">) => {
      crumbSave(t("screens:data.fuel.savedMeal"));
      const saved = { ...meal, id: randomUUID() };
      saveOrSay(saveMealM.mutateAsync, { uid, meal: saved }, say(t("screens:data.fuel.saveTheMeal")));
      haptic.success();
      toast(t("screens:data.fuel.saved", { name: saved.name }));
      return saved;
    },
    deleteMeal: (meal: SavedMeal) => {
      saveOrSay(deleteMealM.mutateAsync, { uid, meal }, say(t("screens:data.fuel.deleteTheMeal")));
      haptic.warning();
      toast(t("screens:data.fuel.deleted", { name: meal.name }), "default", { action: { label: t("screens:data.fuel.undo"), onPress: () => saveOrSay(saveMealM.mutateAsync, { uid, meal }, say(t("screens:data.fuel.restoreTheMeal"))) } });
    },
    saveSleep: (minutes: number, quality: number | null) => {
      crumbSave("sleep");
      saveOrSay(sleepM.mutateAsync, { uid, day: localDateKey(), minutes, quality }, say(t("screens:data.fuel.saveYourSleep")));
      haptic.success();
    },
  }), [uid, toast, fmt, queryClient, say, addFood.mutateAsync, updateFood.mutateAsync, deleteFood.mutateAsync, addWaterM.mutateAsync, deleteWaterM.mutateAsync, saveMealM.mutateAsync, deleteMealM.mutateAsync, sleepM.mutateAsync]);
}
