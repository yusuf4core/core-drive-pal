// 4Core Plus offers on the phone: every entry point (the coach limit card, the Profile card, the recap and Wrapped
// mention, the streak line, a Plus feature's preview) asks usePlusOffer, which asks plusOfferDecision in core. The
// rules are all there (packages/core/src/plus-offers.ts); this only gathers what the member is doing and keeps the
// list of cards closed with Not now today. Nothing counts or limits how often Plus is offered (the owner, 26 December
// 2026).
//
// Where the Not now list is kept: on this phone (AsyncStorage), one list per member, holding only entry point names
// and the UK date (no personal data), today's only. It is removed on sign-out. Stage 1 of Plus has no account field a
// member may write for this (plus_entitlements and plus_purchase_records are written only by the server), and a new
// table only for this was not worth a migration. On a second phone a card closed on the first shows again; moving the
// list to the account later changes only this file (an owner decision).
import { parsePlusDismissals, type PlusDismissal, type PlusEntry, type PlusWhere } from "@4core/core/plus-offers";
import { plusWhereOf, usePlusOfferFrom, type PlusOffer } from "./plus-offer-state";
import { isAdultOn } from "@4core/core/plus";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSegments } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";
import { usePlusStanding } from "@/data/plus";
import { useProfile } from "@/data/queries";
import { useMyTogether } from "@/data/together";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { useGpsSession } from "@/lib/gps-recorder";
import { useLive } from "@/lib/live-workout";

const keyFor = (uid: string) => `plus-not-now:${uid}`;
/** The list of prompts shown, kept before 26 December 2026 while there was a daily limit: removed on sign-out too. */
const oldKeyFor = (uid: string) => `plus-prompts:${uid}`;

// One list in memory for the signed-in member, shared by every entry point on screen.
let current: { uid: string | null; dismissed: PlusDismissal[]; loaded: boolean } = { uid: null, dismissed: [], loaded: false };
const listeners = new Set<() => void>();
const emit = (next: typeof current) => {
  current = next;
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function load(uid: string) {
  if (current.uid === uid) return;
  emit({ uid, dismissed: [], loaded: false });
  void AsyncStorage.getItem(keyFor(uid))
    .then((raw) => (raw ? parsePlusDismissals(JSON.parse(raw)) : []))
    .catch(() => [] as PlusDismissal[])
    .then((dismissed) => {
      if (current.uid === uid) emit({ uid, dismissed, loaded: true });
    });
}

function save(uid: string, dismissed: PlusDismissal[]) {
  if (current.uid !== uid) return;
  emit({ uid, dismissed, loaded: true });
  void AsyncStorage.setItem(keyFor(uid), JSON.stringify(dismissed)).catch(() => undefined);
}

/** Sign-out: the member's Not now list leaves this phone with them. */
export async function forgetPlusPrompts(uid: string | null): Promise<void> {
  if (current.uid === uid) emit({ uid: null, dismissed: [], loaded: false });
  if (uid) await AsyncStorage.multiRemove([keyFor(uid), oldKeyFor(uid)]).catch(() => undefined);
}

/**
 * What the member is in the middle of, for the gate: a live workout, a GPS session, a training together session they
 * are in, onboarding, or a logging screen. The paywall route asks this too.
 */
export function usePlusWhere(): { where: PlusWhere; known: boolean } {
  const segments = useSegments() as string[];
  const live = useLive();
  const gps = useGpsSession();
  const together = useMyTogether(FEATURES.plus);
  const first = segments[0] ?? "";
  return {
    where: plusWhereOf({ first, liveWorkout: live !== null, gpsSession: gps.run !== null, inTogether: together.current !== null }),
    // Until the together query answers, a session could be on: nothing is offered meanwhile. On an error the screens
    // of training together are still caught above, and a live workout or GPS session too.
    known: together.status !== "pending",
  };
}

export type { PlusOffer } from "./plus-offer-state";

/**
 * Whether this entry point may show Plus now (usePlusOfferFrom in plus-offer-state.ts decides). Hidden while anything
 * is unknown: the flag, the age, whether they have Plus (the server row and the store must both have answered, with
 * Plus or with none; a store that cannot be asked, or is not set up in this build, offers nothing), the Not now list,
 * what they are doing.
 */
export function usePlusOffer(entry: PlusEntry, when = true): PlusOffer {
  const uid = useAuth().session?.user.id ?? null;
  const profile = useProfile().data;
  const adult = FEATURES.plus && profile ? isAdultOn(profile.date_of_birth, Date.now()) : null;
  const { standing, known } = usePlusStanding();
  const { where, known: whereKnown } = usePlusWhere();
  const list = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    if (FEATURES.plus && uid) load(uid);
  }, [uid]);
  return usePlusOfferFrom(entry, {
    flagOn: FEATURES.plus,
    uid,
    adult,
    kind: standing?.kind ?? null,
    answers: known,
    where,
    whereKnown,
    list,
    latest: () => current.dismissed,
    save: (dismissed) => {
      if (uid) save(uid, dismissed);
    },
    now: Date.now,
  }, when);
}
