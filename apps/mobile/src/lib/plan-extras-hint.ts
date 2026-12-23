// The plan editor extras first-use hint: shown until the member taps Got it or copies a session, then never again on
// this phone. The phone is read only when the hook first runs, which happens only with the flag on.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

const KEY = "fourcore-plan-extras-hint";
// Unknown until read, so the hint never flashes for a member who has already dismissed it.
let seen: boolean | null = null;
let reading = false;
const listeners = new Set<() => void>();
const set = (next: boolean) => {
  seen = next;
  for (const l of listeners) l();
};

function read() {
  if (reading) return;
  reading = true;
  void AsyncStorage.getItem(KEY)
    .then((v) => set(v === "seen"))
    .catch(() => set(false));
}

export function dismissPlanExtrasHint(): void {
  set(true);
  void AsyncStorage.setItem(KEY, "seen").catch(() => undefined);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** True while the hint should show. Reads the phone the first time it is used. */
export function usePlanExtrasHint(): boolean {
  useEffect(read, []);
  return useSyncExternalStore(subscribe, () => seen === false);
}
