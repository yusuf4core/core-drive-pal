// The collections first-use hint: shown until the member taps Got it, then never again on this phone.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

const KEY = "fourcore-collections-hint";
// Unknown until read, so the hint never flashes for a member who has already dismissed it.
let seen: boolean | null = null;
const listeners = new Set<() => void>();
const set = (next: boolean) => {
  seen = next;
  for (const l of listeners) l();
};
void AsyncStorage.getItem(KEY)
  .then((v) => set(v === "seen"))
  .catch(() => set(false));

export function dismissCollectionsHint(): void {
  set(true);
  void AsyncStorage.setItem(KEY, "seen").catch(() => undefined);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** True while the hint should show. */
export const useCollectionsHint = (): boolean => useSyncExternalStore(subscribe, () => seen === false);
