// The 4Core Plus Not now list on the phone: AsyncStorage, one key per member, holding only entry point names and
// today's UK date (no personal data), and one copy in memory for the signed-in member, shared by every entry point on
// screen. Apart from lib/plus-offers.ts (which only reads it) so tests/plus-not-now-store.test.ts runs it as the app
// does: one member's list never hides a card for another, and sign-out removes it from the phone.
import { parsePlusDismissals, type PlusDismissal } from "@4core/core/plus-offers";
import AsyncStorage from "@react-native-async-storage/async-storage";

/** One key per member. */
export const notNowKey = (uid: string) => `plus-not-now:${uid}`;

export type NotNowList = { uid: string | null; dismissed: PlusDismissal[]; loaded: boolean };

let current: NotNowList = { uid: null, dismissed: [], loaded: false };
const listeners = new Set<() => void>();
const emit = (next: NotNowList) => {
  current = next;
  for (const l of listeners) l();
};

export const subscribeNotNow = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const notNowList = (): NotNowList => current;

/** Loads this member's list (nothing if it is already theirs). Another member's list is dropped first. */
export async function loadNotNow(uid: string): Promise<void> {
  if (current.uid === uid) return;
  emit({ uid, dismissed: [], loaded: false });
  const dismissed = await AsyncStorage.getItem(notNowKey(uid))
    .then((raw) => (raw ? parsePlusDismissals(JSON.parse(raw)) : []))
    .catch(() => [] as PlusDismissal[]);
  if (current.uid === uid) emit({ uid, dismissed, loaded: true });
}

/** Keeps this member's list, in memory and on the phone. Ignored if another member is loaded now. */
export async function saveNotNow(uid: string, dismissed: PlusDismissal[]): Promise<void> {
  if (current.uid !== uid) return;
  emit({ uid, dismissed, loaded: true });
  await AsyncStorage.setItem(notNowKey(uid), JSON.stringify(dismissed)).catch(() => undefined);
}

/** Sign-out: the member's Not now list leaves this phone with them. */
export async function forgetPlusPrompts(uid: string | null): Promise<void> {
  if (current.uid === uid) emit({ uid: null, dismissed: [], loaded: false });
  if (uid) await AsyncStorage.removeItem(notNowKey(uid)).catch(() => undefined);
}
