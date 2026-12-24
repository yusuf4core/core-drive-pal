// + Log opened from Fuel on an earlier day (FEATURES.fuelPastDay, a proposal): held in memory while + Log is open, so
// the sheets it opens can say they add to today. Apart from lib/fuel-day.ts so the drawing parts that read it (the day
// tag) reach no storage and no alerts. The rules are packages/core/src/fuel-past-day.ts.
import { useEffect, useSyncExternalStore } from "react";
import { FEATURES } from "./features";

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
