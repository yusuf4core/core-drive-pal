// The plan editor extras first-use hint: shown until the member taps Got it or copies a session, then never again for
// that member. Kept on the phone per member (keyed by their account id), so a second member on the same phone sees it
// once too. The phone is read only when the hook first runs for a member, which happens only with the flag on.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

export const planExtrasHintKey = (uid: string) => `fourcore-plan-extras-hint:${uid}`;
// Per member: unknown until read, so the hint never flashes for a member who has already dismissed it.
const seen = new Map<string, boolean>();
const reading = new Set<string>();
const listeners = new Set<() => void>();
const set = (uid: string, next: boolean) => {
  seen.set(uid, next);
  for (const l of listeners) l();
};

function read(uid: string) {
  if (reading.has(uid)) return;
  reading.add(uid);
  void AsyncStorage.getItem(planExtrasHintKey(uid))
    .then((v) => {
      // A dismissal while the phone was being read wins.
      if (!seen.get(uid)) set(uid, v === "seen");
    })
    .catch(() => {
      if (!seen.has(uid)) set(uid, false);
    });
}

/** Hides the hint for this member, now and on every later visit. Nothing without a member. */
export function dismissPlanExtrasHint(uid: string | null): void {
  if (!uid) return;
  set(uid, true);
  void AsyncStorage.setItem(planExtrasHintKey(uid), "seen").catch(() => undefined);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** True while the hint should show for this member. Reads the phone the first time it is used for them. */
export function usePlanExtrasHint(uid: string | null): boolean {
  useEffect(() => {
    if (uid) read(uid);
  }, [uid]);
  return useSyncExternalStore(subscribe, () => (uid ? seen.get(uid) === false : false));
}
