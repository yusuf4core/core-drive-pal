// Fuel data on the phone: food, water, saved meals and foods, sleep, and the day's 4 Cores worked out from them.
// Every write goes through packages/api (which runs game-sync), updates the cache first so the screen moves at once,
// and waits offline: paused writes are saved with the cache and replay when the phone is back online.
import { t } from "@/lib/i18n";
import {
  addFoodLogs,
  addWater,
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
import { localDateKey } from "@4core/core/data";
import type { FoodItem } from "@4core/core/foods";
import { liveCores, previousDay, type LiveCores } from "@4core/core/fuel";
import { offersUndo } from "@4core/core/keep-streak";
import { takeBack } from "@4core/core/optimistic";
import { saveOrSay } from "@/lib/save-or-say";
import { ageOn, userProfileFromRow } from "@4core/core/game-replay";
import type { LogEntry, SavedMeal } from "@4core/core/log";
import { isTrainingDay } from "@4core/core/next-up";
import type { WorkoutEntry } from "@4core/core/programmes";
import { closesPerformance, entryCredit, performanceShare } from "@4core/core/workout-credit";
import { dayActivityKcal, dayImportedKcal } from "@4core/core/activities";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useCallback } from "react";
import { settingsKey, useSettings } from "./settings";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { useFormat } from "@/lib/units";
import { db } from "@/lib/supabase";
import { useToast } from "@/ui";
import { queryKeys, useActivePlan, useDailyProgress, useProfile, useWeekWorkouts } from "./queries";
import { crumbSave } from "@/lib/breadcrumbs";
import { currentPrefs, currentWeekSetting, useUnits } from "@/lib/prefs";
import type { LiquidUnit } from "@4core/core/units";
import { track } from "@/lib/analytics";

/** Recents and copy menus look back this far. */
export const FOOD_DAYS = 15;

type WaterRow = Tables<"water_logs">;
type SleepRow = Tables<"sleep_logs">;
type OwnFood = { id: string; food: FoodItem & { basedOn?: string } };

export const fuelKeys = {
  food: (uid: string) => [uid, "fuel", "food"] as const,
  water: (uid: string, day: string) => [uid, "fuel", "water", day] as const,
  savedMeals: (uid: string) => [uid, "fuel", "saved-meals"] as const,
  savedFoods: (uid: string) => [uid, "fuel", "saved-foods"] as const,
  sleep: (uid: string, day: string) => [uid, "fuel", "sleep", day] as const,
  watchReadiness: (uid: string, day: string) => [uid, "fuel", "watch-readiness", day] as const,
};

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

function coresFrom(s: CoreSources, day: string): LiveCores | null {
  if (!s.profile) return null;
  const sleepHours = s.sleep ? s.sleep.duration_min / 60 : null;
  return liveCores({
    profile: userProfileFromRow(s.profile),
    age: ageOn(s.profile.date_of_birth, Date.now()),
    entries: (s.food ?? []).filter((e) => e.date === day),
    waterMl: (s.water ?? []).reduce((n, w) => n + w.amount_ml, 0),
    trainingDay: s.plan ? isTrainingDay(s.plan.programme, new Date(), s.workouts ?? [], currentWeekSetting()) : false,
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
  return { cores, loading: profile.isPending || food.isPending || water.isPending, refetch };
}

// ---------------------------------------------------------------- Writes

type AddFoodVars = { uid: string; entries: LogEntry[]; ownFoods?: OwnFood[] };
type EntryVars = { uid: string; entry: LogEntry };
type WaterVars = { uid: string; row: WaterRow };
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

/** After a write: refresh what the server worked out (game state, streak) and save today's 4 Cores row. */
async function afterWrite(client: QueryClient, uid: string) {
  await Promise.allSettled([client.invalidateQueries({ queryKey: [uid, "fuel"] }), client.invalidateQueries({ queryKey: queryKeys.gameState(uid) })]);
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
  const settle = (uid: string) => void afterWrite(client, uid);

  client.setMutationDefaults(K.addFood, {
    scope: FOOD_SCOPE,
    mutationFn: async ({ entries, ownFoods }: AddFoodVars) => {
      for (const own of ownFoods ?? []) await saveFood(db, own.food, { id: own.id });
      return addFoodLogs(db, entries);
    },
    onMutate: async ({ uid, entries }: AddFoodVars) => {
      await client.cancelQueries({ queryKey: fuelKeys.food(uid) });
      client.setQueryData<LogEntry[]>(fuelKeys.food(uid), (old) => upsertById(old, entries));
    },
    // A failed save takes back what it showed: the refetch after it can fail too, and would leave the entries up.
    onError: (_e, { uid, entries }: AddFoodVars) => void client.setQueryData<LogEntry[]>(fuelKeys.food(uid), (old) => takeBack(old, { added: entries })),
    onSettled: (_d, _e, { uid }: AddFoodVars) => settle(uid),
  });
  client.setMutationDefaults(K.updateFood, {
    mutationFn: ({ entry }: EntryVars) => updateFoodLog(db, entry),
    onMutate: async ({ uid, entry }: EntryVars) => {
      await client.cancelQueries({ queryKey: fuelKeys.food(uid) });
      const before = client.getQueryData<LogEntry[]>(fuelKeys.food(uid))?.find((x) => x.id === entry.id);
      client.setQueryData<LogEntry[]>(fuelKeys.food(uid), (old) => upsertById(old, [entry]));
      return { before };
    },
    onError: (_e, { uid }: EntryVars, ctx?: { before?: LogEntry }) => {
      if (ctx?.before) client.setQueryData<LogEntry[]>(fuelKeys.food(uid), (old) => takeBack(old, { replaced: [ctx.before as LogEntry] }));
    },
    onSettled: (_d, _e, { uid }: EntryVars) => settle(uid),
  });
  client.setMutationDefaults(K.deleteFood, {
    scope: FOOD_SCOPE,
    mutationFn: ({ entry }: EntryVars) => deleteFoodLog(db, entry.id),
    onMutate: async ({ uid, entry }: EntryVars) => {
      await client.cancelQueries({ queryKey: fuelKeys.food(uid) });
      client.setQueryData<LogEntry[]>(fuelKeys.food(uid), (old) => withoutId(old, entry.id));
    },
    onError: (_e, { uid, entry }: EntryVars) => void client.setQueryData<LogEntry[]>(fuelKeys.food(uid), (old) => takeBack(old, { removed: [entry] })),
    onSettled: (_d, _e, { uid }: EntryVars) => settle(uid),
  });
  client.setMutationDefaults(K.addWater, {
    mutationFn: ({ row }: WaterVars) => addWater(db, row.logged_on, row.amount_ml, { id: row.id }),
    onMutate: async ({ uid, row }: WaterVars) => {
      await client.cancelQueries({ queryKey: fuelKeys.water(uid, row.logged_on) });
      client.setQueryData<WaterRow[]>(fuelKeys.water(uid, row.logged_on), (old) => upsertById(old, [row]));
    },
    // A failed save takes the glass back at once, on the sheet, Today, Fuel and Getting started (all read this list).
    onError: (_e, { uid, row }: WaterVars) => void client.setQueryData<WaterRow[]>(fuelKeys.water(uid, row.logged_on), (old) => takeBack(old, { added: [row] })),
    onSettled: (_d, _e, { uid }: WaterVars) => settle(uid),
  });
  client.setMutationDefaults(K.deleteWater, {
    mutationFn: ({ row }: WaterVars) => deleteWater(db, row.id),
    onMutate: async ({ uid, row }: WaterVars) => {
      await client.cancelQueries({ queryKey: fuelKeys.water(uid, row.logged_on) });
      client.setQueryData<WaterRow[]>(fuelKeys.water(uid, row.logged_on), (old) => withoutId(old, row.id));
    },
    onError: (_e, { uid, row }: WaterVars) => void client.setQueryData<WaterRow[]>(fuelKeys.water(uid, row.logged_on), (old) => takeBack(old, { removed: [row] })),
    onSettled: (_d, _e, { uid }: WaterVars) => settle(uid),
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
    onSettled: (_d, _e, { uid }: SleepVars) => settle(uid),
  });
}

/** The Fuel writes, with haptics, toasts and Undo. Each returns at once: the cache moves first. */
export function useFuelActions() {
  const uid = useUid() ?? "-";
  const toast = useToast();
  const fmt = useFormat();
  const queryClient = useQueryClient();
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

  return {
    /**
     * With `logged`, says it in a toast with Undo, which removes exactly these entries through deleteFoodLog (game-sync
     * runs again). A food saved as the member's own on the way stays in their foods: it is not a log.
     */
    logFood: (entries: LogEntry[], ownFoods: OwnFood[] = [], logged?: string) => {
      crumbSave(t("screens:data.fuel.foodX", { entries: entries.length }));
      saveOrSay(addFood.mutateAsync, { uid, entries, ownFoods }, say(t("screens:data.fuel.saveThat")));
      if (entries.length > 0) void track("log_food");
      haptic.success();
      // Shown as the log sheets close, so Undo gets the longer window. No haptic on Undo, as for water.
      if (logged && entries.length > 0 && offersUndo({ kind: "food" })) {
        toast(logged, "default", { afterSheet: true, action: { label: t("screens:data.fuel.undo"), onPress: () => { for (const entry of entries) saveOrSay(deleteFood.mutateAsync, { uid, entry }, say(t("screens:data.fuel.undoThat"))); } } });
      } else if (logged) toast(logged);
    },
    updateFood: (entry: LogEntry) => {
      crumbSave(t("screens:data.fuel.foodEdit"));
      saveOrSay(updateFood.mutateAsync, { uid, entry }, say(t("screens:data.fuel.saveThatChange")));
      haptic.success();
    },
    removeFood: (entry: LogEntry) => {
      saveOrSay(deleteFood.mutateAsync, { uid, entry }, say(t("screens:data.fuel.removeThat")));
      haptic.warning();
      toast(t("screens:data.fuel.removedFromFuel"), "default", { action: { label: t("screens:data.fuel.undo"), onPress: () => saveOrSay(addFood.mutateAsync, { uid, entries: [entry] }, say(t("screens:data.fuel.restoreThat"))) } });
    },
    addWater: (ml: number) => {
      crumbSave("water");
      const now = new Date().toISOString();
      const row: WaterRow = { id: randomUUID(), user_id: uid, logged_on: localDateKey(), logged_at: now, amount_ml: Math.round(ml), created_at: now, updated_at: now };
      saveOrSay(addWaterM.mutateAsync, { uid, row }, say(t("screens:data.fuel.addWater")));
      void track("log_water");
      haptic.tap();
      toast(t("screens:data.fuel.addedWater", { amount: fmt.water(row.amount_ml) }), "default", { action: { label: t("screens:data.fuel.undo"), onPress: () => saveOrSay(deleteWaterM.mutateAsync, { uid, row }, say(t("screens:data.fuel.undoThat"))) } });
    },
    removeWater: (row: WaterRow) => {
      saveOrSay(deleteWaterM.mutateAsync, { uid, row }, say(t("screens:data.fuel.removeThat")));
      haptic.warning();
      toast(t("screens:data.fuel.removedWater", { amount: fmt.water(row.amount_ml) }), "default", { action: { label: t("screens:data.fuel.undo"), onPress: () => saveOrSay(addWaterM.mutateAsync, { uid, row }, say(t("screens:data.fuel.restoreThat"))) } });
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
  };
}
