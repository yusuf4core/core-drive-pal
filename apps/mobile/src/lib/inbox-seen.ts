// When the member last looked at the notifications inbox, kept on this phone (AsyncStorage) per account, so the bell
// can show a dot for anything newer. Nothing about it goes to the server. The rules are packages/core/src/inbox.ts.
import { parseSeenAt } from "@4core/core/inbox";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

const key = (uid: string) => `fourcore-inbox-seen:${uid}`;
// undefined: not read from the phone yet. null: never looked.
const seen = new Map<string, number | null>();
const listeners = new Set<() => void>();
const changed = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

async function load(uid: string): Promise<void> {
  if (seen.has(uid)) return;
  const raw = await AsyncStorage.getItem(key(uid)).catch(() => null);
  if (!seen.has(uid)) seen.set(uid, parseSeenAt(raw));
  changed();
}

/** The last look, null if never, undefined while it is read from the phone. */
export function useInboxSeenAt(uid: string | null): number | null | undefined {
  useEffect(() => {
    if (uid) void load(uid);
  }, [uid]);
  return useSyncExternalStore(subscribe, () => (uid ? seen.get(uid) : undefined));
}

/** Remembers a look. Only ever moves forward. */
export async function markInboxSeen(uid: string, at: number | null): Promise<void> {
  if (at === null) return;
  const before = seen.get(uid) ?? null;
  if (before !== null && before >= at) return;
  seen.set(uid, at);
  changed();
  await AsyncStorage.setItem(key(uid), String(at)).catch(() => undefined);
}
