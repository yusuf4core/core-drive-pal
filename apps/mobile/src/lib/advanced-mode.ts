// Advanced mode: RIR, RPE, %1RM, e1RM trends, weekly sets per muscle, deloads and failure guidance, each with an (i).
// Off until the member turns it on in Settings > Training. Kept on the phone, like celebration sounds.
import type { TrainingView } from "@4core/core/workout-session";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

const KEY = "fourcore-advanced-mode";
let on = false;
const listeners = new Set<() => void>();
const set = (next: boolean) => {
  on = next;
  for (const l of listeners) l();
};
void AsyncStorage.getItem(KEY).then((v) => set(v === "on")).catch(() => undefined);

export function setAdvancedMode(next: boolean): void {
  set(next);
  void AsyncStorage.setItem(KEY, next ? "on" : "off").catch(() => undefined);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useAdvancedMode = (): boolean => useSyncExternalStore(subscribe, () => on);
/** How targets are worded right now. */
export const useTrainingView = (): TrainingView => (useAdvancedMode() ? "advanced" : "plain");
