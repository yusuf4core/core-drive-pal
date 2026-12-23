// The collections first-use hint: shown until the member taps Got it (or opens anything from a collection), then never
// again for that member. Kept on the phone per member, as celebrations are (lib/celebrations.ts), so a second member
// on the same phone sees it once too. Read only when a collection screen asks, never at launch.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth";

const KEY = (uid: string) => `fourcore-collections-hint:${uid}`;
// Per member: unknown until read, so the hint never flashes for a member who has already seen it.
const seen = new Map<string, boolean>();
const reading = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

function read(uid: string): void {
  if (seen.has(uid) || reading.has(uid)) return;
  reading.add(uid);
  void AsyncStorage.getItem(KEY(uid))
    .then((v) => seen.set(uid, v === "seen"))
    .catch(() => seen.set(uid, false))
    .finally(() => {
      reading.delete(uid);
      emit();
    });
}

/** The member has seen the hint. */
export function dismissCollectionsHint(uid: string | null | undefined): void {
  if (!uid) return;
  seen.set(uid, true);
  emit();
  void AsyncStorage.setItem(KEY(uid), "seen").catch(() => undefined);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Whether the hint should show for the signed-in member, and how to dismiss it. */
export function useCollectionsHint(): { show: boolean; dismiss: () => void } {
  const uid = useAuth().session?.user.id ?? null;
  useEffect(() => {
    if (uid) read(uid);
  }, [uid]);
  const show = useSyncExternalStore(subscribe, () => (uid ? seen.get(uid) === false : false));
  return { show, dismiss: () => dismissCollectionsHint(uid) };
}
