// Fine-tune your plan: whether the member closed the card on Train. Kept on the phone, per member. The card's
// contents are packages/core (fineTune), from the answers saved with the plan. Once closed it stays reachable from
// Settings > Training.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

const KEY = "fourcore-fine-tune-closed";
let closed: Record<string, true> = {};
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};
const loaded = AsyncStorage.getItem(KEY)
  .then((raw) => {
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    if (v && typeof v === "object") closed = Object.fromEntries(Object.keys(v).map((k) => [k, true as const]));
  })
  .catch(() => undefined)
  .finally(emit);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Hides the card on Train for this member. */
export function closeFineTune(uid: string): void {
  closed = { ...closed, [uid]: true };
  emit();
  void AsyncStorage.setItem(KEY, JSON.stringify(closed)).catch(() => undefined);
}

export function useFineTuneClosed(uid: string | null): boolean {
  useEffect(() => {
    void loaded;
  }, []);
  return useSyncExternalStore(subscribe, () => (uid ? closed[uid] === true : true));
}
