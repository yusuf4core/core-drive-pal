// The phone's Reduce Motion setting, kept up to date while the app is open. (Reanimated's own hook reads it once.)
import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

let reduced = false;
const listeners = new Set<() => void>();
const set = (next: boolean) => {
  if (next === reduced) return;
  reduced = next;
  for (const l of listeners) l();
};
void AccessibilityInfo.isReduceMotionEnabled().then(set).catch(() => undefined);
AccessibilityInfo.addEventListener("reduceMotionChanged", set);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useReduceMotion = (): boolean => useSyncExternalStore(subscribe, () => reduced);
