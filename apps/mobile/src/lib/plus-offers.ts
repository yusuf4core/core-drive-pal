// 4Core Plus offers on the phone: every entry point (the coach limit card, the Profile card, the recap and Wrapped
// mention, the streak line, a Plus feature's preview) asks usePlusOffer, which asks plusOfferDecision in core. The
// rules are all there (packages/core/src/plus-offers.ts); this only gathers what the member is doing and keeps the
// history of prompts shown.
//
// Where the history is kept: on this phone (AsyncStorage), one list per member, holding only entry point names and UK
// dates (no personal data). It is removed on sign-out. Stage 1 of Plus has no account field a member may write for
// this (plus_entitlements and plus_purchase_records are written only by the server), and a new table only to count
// prompts was not worth a migration. On two phones a member could see one prompt on each in a day; the rule in core is
// the same either way, and moving the list to the account later changes only this file (an owner decision).
import { parsePromptHistory, type PlusEntry, type PlusWhere, type PromptRecord } from "@4core/core/plus-offers";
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

const keyFor = (uid: string) => `plus-prompts:${uid}`;

// One list in memory for the signed-in member, shared by every entry point on screen.
let current: { uid: string | null; history: PromptRecord[]; loaded: boolean } = { uid: null, history: [], loaded: false };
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
  emit({ uid, history: [], loaded: false });
  void AsyncStorage.getItem(keyFor(uid))
    .then((raw) => (raw ? parsePromptHistory(JSON.parse(raw)) : []))
    .catch(() => [] as PromptRecord[])
    .then((history) => {
      if (current.uid === uid) emit({ uid, history, loaded: true });
    });
}

function save(uid: string, history: PromptRecord[]) {
  if (current.uid !== uid) return;
  emit({ uid, history, loaded: true });
  void AsyncStorage.setItem(keyFor(uid), JSON.stringify(history)).catch(() => undefined);
}

/** Sign-out: the member's prompt list leaves this phone with them. */
export async function forgetPlusPrompts(uid: string | null): Promise<void> {
  if (current.uid === uid) emit({ uid: null, history: [], loaded: false });
  if (uid) await AsyncStorage.removeItem(keyFor(uid)).catch(() => undefined);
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
 * Whether this entry point may show Plus now (usePlusOfferFrom in plus-offer-state.ts decides, records and draws).
 * Hidden while anything is unknown: the flag, the age, whether they have Plus (the server row and the store must both
 * have answered, with Plus or with none; a store that cannot be asked, or is not set up in this build, offers nothing),
 * the history, what they are doing.
 */
export function usePlusOffer(entry: PlusEntry, when = true, visible = when): PlusOffer {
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
    latest: () => current.history,
    save: (history) => {
      if (uid) save(uid, history);
    },
    now: Date.now,
  }, when, visible);
}
