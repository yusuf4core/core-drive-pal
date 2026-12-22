// Fuel on an earlier day (FEATURES.fuelPastDay, a proposal): the day Fuel shows, kept in memory while the app runs, the
// first-use tip (kept on this phone), and the day a log sheet writes to. The rules are packages/core/src/fuel-past-day.ts.
import { localDateKey } from "@4core/core/data";
import { logDay, shownDay } from "@4core/core/fuel-past-day";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { FEATURES } from "./features";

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

/** After this long away from the app, Fuel opens on today again. */
const BACK_TO_TODAY_MS = 15 * 60_000;

/** The day Fuel shows (YYYY-MM-DD), and a setter. Null or today's date both mean today. */
export function useFuelDay(): [string, (day: string | null) => void] {
  const stored = useSyncExternalStore(subscribeDay, () => picked);
  const today = localDateKey();
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAt = Date.now();
      if (state === "active" && leftAt !== null && Date.now() - leftAt >= BACK_TO_TODAY_MS) setPicked(null);
      if (state === "active") leftAt = null;
    });
    return () => sub.remove();
  }, []);
  return [shownDay(stored, today), (day) => setPicked(day === null || day === localDateKey() ? null : day)];
}

/** The day Fuel shows, for + Log's note. Null while Fuel is on today, or with the feature off. */
export function useFuelPickedDay(): string | null {
  const stored = useSyncExternalStore(subscribeDay, () => picked);
  return FEATURES.fuelPastDay ? stored : null;
}

/** The day a log sheet writes to: its `date` route parameter when that is a day that can be changed, else today. */
export function useLogDay(): string {
  const { date } = useLocalSearchParams<{ date?: string }>();
  return logDay(date, localDateKey(), FEATURES.fuelPastDay);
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
