// 4Core Plus offers on the phone: every entry point (the coach limit card, the Profile card, the recap and Wrapped
// mention, the streak line, a Plus feature's preview) asks usePlusOffer, which asks plusOfferDecision in core. The
// rules are all there (packages/core/src/plus-offers.ts); this only gathers what the member is doing and keeps the
// history of prompts shown.
//
// Where the history is kept: on this phone (AsyncStorage), one list per member. Stage 1 of Plus has no account field
// a member may write for this (plus_entitlements and plus_purchase_records are written only by the server), and a new
// table only to count prompts was not worth a migration. On two phones a member could see one prompt on each in a day;
// the rule in core is the same either way, and moving the list to the account later changes only this file.
import { isUnrequested, plusOfferDecision, dismissPlusPrompt, parsePromptHistory, recordPlusPrompt, type PlusEntry, type PromptRecord } from "@4core/core/plus-offers";
import { isAdultOn } from "@4core/core/plus";
import { isLoggingRoute } from "@4core/core/play-fair";
import { ukDate } from "@4core/core/time-zones";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSegments } from "expo-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePlusStanding } from "@/data/plus";
import { useProfile } from "@/data/queries";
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

export type PlusOffer = { show: boolean; notNow: () => void };

/**
 * Whether this entry point may show Plus now. Hidden while anything is unknown (the flag, the age, whether they have
 * Plus, the history). An unrequested prompt is recorded the first time it shows today; Not now closes it for the day.
 * `when` is the entry point's own condition: false hides it and records nothing.
 */
export function usePlusOffer(entry: PlusEntry, when = true): PlusOffer {
  const uid = useAuth().session?.user.id ?? null;
  const profile = useProfile().data;
  const adult = FEATURES.plus && profile ? isAdultOn(profile.date_of_birth, Date.now()) : null;
  const { standing } = usePlusStanding();
  // A store that cannot sell here (unavailable) or an under 18 (youth) is never offered anything.
  const hasPlus = standing === null ? null : standing.kind === "plus" ? true : standing.kind === "free" || standing.kind === "ended" ? false : null;
  const segments = useSegments() as string[];
  const live = useLive();
  const gps = useGpsSession();
  const store = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    if (FEATURES.plus && uid) load(uid);
  }, [uid]);
  const [today] = useState(() => ukDate(Date.now()));
  const first = segments[0] ?? "";
  const decision = plusOfferDecision(entry, {
    flagOn: FEATURES.plus,
    adult,
    hasPlus,
    where: {
      workout: live !== null,
      gps: gps.run !== null,
      onboarding: first === "(auth)" || first === "(onboarding)",
      logging: isLoggingRoute(first),
      // Training together runs in its own screens (a live workout is caught above as well).
      together: first === "together",
    },
    history: store.history,
    today,
  });
  // `when`: the entry point's own moment (the coach at its free limit, the last card on screen). Nothing is recorded before it.
  const show = when && decision.show && store.loaded && store.uid === uid;
  useEffect(() => {
    if (show && uid && isUnrequested(entry) && !current.history.some((r) => r.entry === entry && r.day === today)) save(uid, recordPlusPrompt(current.history, entry, today));
  }, [show, uid, entry, today]);
  return {
    show,
    notNow: () => {
      if (uid) save(uid, dismissPlusPrompt(current.history, entry, today));
    },
  };
}
