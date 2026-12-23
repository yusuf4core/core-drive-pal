// Fuel on an earlier day (FEATURES.fuelPastDay, a proposal): the day Fuel shows, kept in memory while the app runs, the
// first-use tip (kept on this phone), the day a log sheet writes to, and the check made at the moment of a write. The
// rules are packages/core/src/fuel-past-day.ts.
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { backToToday, closedWords, logDay, shownDay, writeCheck } from "@4core/core/fuel-past-day";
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
 * The day a log sheet writes to: its `date` route parameter when that is a day that can be changed, else today. Read
 * once when the sheet opens, so midnight never quietly moves a half-filled sheet to another day: the write is checked
 * again instead (writeAllowed).
 */
export function useLogDay(): string {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const [frozen] = useState(() => logDay(date, localDateKey(), FEATURES.fuelPastDay));
  // With the feature off, today as each render reads it, exactly as the sheets did on main.
  return FEATURES.fuelPastDay ? frozen : localDateKey();
}

/** For a write made straight from a sheet (Quick add): the sheet's day, or with the feature off today as read now, as on main. */
export function writeDay(day: string): string {
  return FEATURES.fuelPastDay ? day : localDateKey();
}

// ---------------------------------------------------------------- At the moment of a write

/**
 * Before a write to `day`: true when it may go ahead (always with the feature off). If midnight has passed and the day
 * can no longer be changed, nothing is written and the member is told. With `moveTo`, a new entry is offered to what is
 * now yesterday instead.
 */
export function writeAllowed(day: string, moveTo?: (yesterday: string) => void): boolean {
  const today = localDateKey();
  if (writeCheck(day, today, FEATURES.fuelPastDay) === "ok") return true;
  const words = closedWords(day, today, moveTo !== undefined);
  if (moveTo) {
    Alert.alert(words.title, words.body, [
      { text: t("fuelPastDay:closed.notNow"), style: "cancel" },
      { text: t("fuelPastDay:closed.move"), onPress: () => moveTo(previousDay(today)) },
    ]);
  } else {
    Alert.alert(words.title, words.body, [{ text: t("fuelPastDay:closed.ok") }]);
  }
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
