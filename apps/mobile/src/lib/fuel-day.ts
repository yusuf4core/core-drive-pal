// Fuel on an earlier day (FEATURES.fuelPastDay, a proposal): the day Fuel shows, kept in memory while the app runs, the
// first-use tip (kept on this phone), the day a log sheet writes to, and the check made at the moment of a write. The
// rules are packages/core/src/fuel-past-day.ts.
import { localDateKey } from "@4core/core/data";
import { backToToday, closedWords, logDay, loggedToToday, shownDay, tabTapToToday, writeCheck } from "@4core/core/fuel-past-day";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, type Href } from "expo-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Alert, AppState } from "react-native";
import { t } from "./i18n";
import { FEATURES } from "./features";

// ---------------------------------------------------------------- Today, kept current across midnight

/**
 * Today's date, which changes at midnight while the screen is open (a timer to the next midnight, and a check when the
 * app comes back, as timers wait while it is in the background). So a Fuel left on yesterday becomes read-only at
 * midnight instead of writing to the day before yesterday.
 */
export function useToday(): string {
  const [today, setToday] = useState(localDateKey);
  useEffect(() => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    const timer = setTimeout(() => setToday(localDateKey()), next.getTime() - now.getTime());
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") setToday(localDateKey());
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [today]);
  return today;
}

// ---------------------------------------------------------------- The day Fuel shows

let picked: string | null = null;
let leftAt: number | null = null;
const dayListeners = new Set<() => void>();
const setPicked = (next: string | null) => {
  if (next === picked) return;
  picked = next;
  for (const l of dayListeners) l();
};
const subscribeDay = (l: () => void) => {
  dayListeners.add(l);
  return () => dayListeners.delete(l);
};

/** The day Fuel shows (YYYY-MM-DD), and a setter. Null or today's date both mean today. */
export function useFuelDay(today: string): [string, (day: string | null) => void] {
  const stored = useSyncExternalStore(subscribeDay, () => picked);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAt = Date.now();
      // After 15 minutes away (BACK_TO_TODAY_MS in core), Fuel opens on today again.
      if (state === "active" && backToToday(leftAt, Date.now())) setPicked(null);
      if (state === "active") leftAt = null;
    });
    return () => sub.remove();
  }, []);
  return [shownDay(stored, today), (day) => setPicked(day === null || day === localDateKey() ? null : day)];
}

/**
 * Where + Log goes: "/log", as on main, and with the feature on it says when it was opened with Fuel in front, so + Log
 * can offer yesterday while Fuel is on yesterday (plusLogPill in core).
 */
export function plusLogHref(pathname: string): Href {
  return FEATURES.fuelPastDay && pathname === "/fuel" ? { pathname: "/log", params: { from: "fuel" } } : "/log";
}

/** The day Fuel shows, for + Log's line. Null while Fuel is on today, or with the feature off. */
export function useFuelPickedDay(): string | null {
  const stored = useSyncExternalStore(subscribeDay, () => picked);
  return FEATURES.fuelPastDay ? stored : null;
}

/**
 * A tap on the Fuel tab (the tabs layout calls this with the feature on only). `focused`: Fuel was already in front,
 * so it is a second tap: an earlier day goes back to today (tabTapToToday in core). The tab bar's own scroll to the
 * top happens as before.
 */
export function fuelTabTap(focused: boolean): void {
  if (tabTapToToday(picked, focused)) setPicked(null);
}

// ---------------------------------------------------------------- + Log opened from Fuel on an earlier day

let viaPlusLog = false;
const plusListeners = new Set<() => void>();
const setViaPlusLog = (next: boolean) => {
  if (next === viaPlusLog) return;
  viaPlusLog = next;
  for (const l of plusListeners) l();
};
const subscribePlus = (l: () => void) => {
  plusListeners.add(l);
  return () => plusListeners.delete(l);
};

/**
 * Held by + Log while it says “Adding to today” (opened from Fuel on an earlier day). The sheets it opens stay above
 * it, so they read it to say the same: a tag, and the toast after logging.
 */
export function useHoldPlusLogToday(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    setViaPlusLog(true);
    return () => setViaPlusLog(false);
  }, [on]);
}

/** Whether this sheet was opened from + Log while Fuel showed an earlier day. Always false with the feature off. */
export function usePlusLogToday(): boolean {
  const held = useSyncExternalStore(subscribePlus, () => viaPlusLog);
  return FEATURES.fuelPastDay ? held : false;
}

/**
 * The toast after logging food to `day` from a sheet: “Logged to today’s Snacks” when + Log was opened while Fuel
 * showed an earlier day (Fuel is still on that day), else null for the sheet's own words, as on main.
 */
export function useLoggedToToday(): (count: number, label: string, day: string) => string | null {
  const via = usePlusLogToday();
  return (count, label, day) => loggedToToday(count, label, via, day, localDateKey());
}

/**
 * The earlier day a log sheet was opened for (its `date` route parameter, when that day can be changed), read once when
 * the sheet opens, so midnight never quietly moves a half-filled sheet to another day: the write is checked again
 * instead (writeAllowed). Null for a sheet opened for today, and always with the feature off.
 */
function useSheetPastDay(): string | null {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const [frozen] = useState(() => {
    const today = localDateKey();
    const day = logDay(date, today, FEATURES.fuelPastDay);
    return day === today ? null : day;
  });
  return FEATURES.fuelPastDay ? frozen : null;
}

/**
 * The day a log sheet writes to: the earlier day it was opened for, else today as each render reads it, exactly as the
 * sheets did on main.
 */
export function useLogDay(): string {
  return useSheetPastDay() ?? localDateKey();
}

/**
 * For a write made straight from a sheet (Quick add): the earlier day it was opened for, else today as read at the
 * moment of the write, as on main (a today sheet saved after midnight writes to the new today).
 */
export function useWriteDay(): () => string {
  const past = useSheetPastDay();
  return () => past ?? localDateKey();
}

// ---------------------------------------------------------------- At the moment of a write

/**
 * The alert when a write is refused at midnight. Every day in it is named by its date (closedWords in core). With
 * `moveTo`, a new entry is offered to the new yesterday.
 */
export function showClosedAlert(day: string, today: string, moveTo?: (to: string) => void): void {
  const words = closedWords(day, today, moveTo !== undefined);
  if (moveTo) {
    Alert.alert(words.title, words.body, [
      { text: t("fuelPastDay:closed.notNow"), style: "cancel" },
      { text: words.move, onPress: () => moveTo(words.moveTo) },
    ]);
  } else {
    Alert.alert(words.title, words.body, [{ text: t("fuelPastDay:closed.ok") }]);
  }
}

/**
 * Before a write to `day`: true when it may go ahead (always with the feature off). If midnight has passed and the day
 * can no longer be changed, nothing is written and the member is told. With `moveTo`, a new entry is offered to what is
 * now yesterday instead.
 */
export function writeAllowed(day: string, moveTo?: (to: string) => void): boolean {
  const today = localDateKey();
  if (writeCheck(day, today, FEATURES.fuelPastDay) === "ok") return true;
  showClosedAlert(day, today, moveTo);
  return false;
}

// ---------------------------------------------------------------- The first-use tip

const HINT_KEY = "fourcore-fuel-day-hint";
let hintDismissed: boolean | null = null;
const hintListeners = new Set<() => void>();
const setHint = (next: boolean) => {
  hintDismissed = next;
  for (const l of hintListeners) l();
};
void AsyncStorage.getItem(HINT_KEY).then((v) => setHint(v === "dismissed")).catch(() => setHint(false));
const subscribeHint = (l: () => void) => {
  hintListeners.add(l);
  return () => hintListeners.delete(l);
};

/** Whether the tip was dismissed: null until read from the phone. */
export const useDayHintDismissed = (): boolean | null => useSyncExternalStore(subscribeHint, () => hintDismissed);

export function dismissDayHint(): void {
  setHint(true);
  void AsyncStorage.setItem(HINT_KEY, "dismissed").catch(() => undefined);
}
