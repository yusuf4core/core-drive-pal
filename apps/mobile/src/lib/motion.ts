// The phone's Reduce Motion setting, kept up to date while the app is open, plus the app's own Reduce animations. (Reanimated's own hook reads it once.)
import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";
import { usePrefs } from "./prefs";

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

/** The phone's Reduce Motion, or Reduce animations in Settings > Appearance: either one turns animation down. */
export const useReduceMotion = (): boolean => {
  const system = useSyncExternalStore(subscribe, () => reduced);
  return usePrefs().reduceAnimations || system;
};
