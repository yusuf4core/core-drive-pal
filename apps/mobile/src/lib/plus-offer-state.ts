// The part of usePlusOffer that decides and draws, given what the phone knows. It imports only core, so the component
// tests run it as the app does (tests/components/plus-offer.test.tsx). usePlusOffer in lib/plus-offers.ts gathers the
// member, the standing, the store's reply, where they are and the saved Not now list, and hands them here. The rules
// are all in core (packages/core/src/plus-offers.ts).
import { dismissPlusPrompt, plusKnown, plusOfferDecision, type Answer, type PlusDismissal, type PlusEntry, type PlusOfferInput, type PlusWhere, type StoreReply } from "@4core/core/plus-offers";
import { isLoggingRoute } from "@4core/core/play-fair";
import { ukDate } from "@4core/core/time-zones";

export type PlusOffer = { show: boolean; notNow: () => void };

/**
 * What the member is in the middle of, from the route's first segment, the live workout, the GPS session and the
 * training together session they are in (a session they are only invited to does not count).
 */
export function plusWhereOf(x: { first: string; liveWorkout: boolean; gpsSession: boolean; inTogether: boolean }): PlusWhere {
  return {
    workout: x.liveWorkout,
    gps: x.gpsSession,
    onboarding: x.first === "(auth)" || x.first === "(onboarding)",
    logging: isLoggingRoute(x.first),
    together: x.first === "together" || x.inTogether,
  };
}

export type PlusOfferContext = {
  flagOn: boolean;
  uid: string | null;
  /** Null while the age is not known. */
  adult: boolean | null;
  /** usePlusStanding's kind, or null while it has none. */
  kind: string | null;
  /** What the server row and the store have answered (usePlusStanding's `known`). */
  answers: { row: Answer; store: Answer; storeReply: StoreReply };
  where: PlusWhere;
  whereKnown: boolean;
  /** The saved Not now list as drawn, and whose it is. */
  list: { uid: string | null; dismissed: PlusDismissal[]; loaded: boolean };
  /** The saved Not now list as it is at this moment (it may have changed since the screen drew). */
  latest: () => PlusDismissal[];
  save: (dismissed: PlusDismissal[]) => void;
  now: () => number;
};

/**
 * `when`: the entry point's own condition (the coach at its free limit, the recap's last card reached). False hides it.
 * Nothing is counted or recorded by showing: there is no daily or weekly limit. Not now records only that this card
 * was closed here today (dismissPlusPrompt), so it stays closed in this place until the next UK day.
 */
export function usePlusOfferFrom(entry: PlusEntry, c: PlusOfferContext, when = true): PlusOffer {
  // Known only once the server row has loaded and the store has answered, with Plus or with none (plusKnown).
  const hasPlus = plusKnown({ ...c.answers, kind: c.kind });
  // The Not now list must have loaded for this member, or a card closed today could flash back.
  const ready = c.whereKnown && c.list.loaded && c.list.uid === c.uid && c.uid !== null;
  // The UK date at the moment of deciding: a screen left open past midnight decides against the new day.
  const input: PlusOfferInput = { flagOn: c.flagOn, adult: c.adult, hasPlus, where: c.where, dismissed: c.list.dismissed, today: ukDate(c.now()) };
  return {
    show: when && ready && plusOfferDecision(entry, input).show,
    notNow: () => {
      if (c.uid) c.save(dismissPlusPrompt(c.latest(), entry, ukDate(c.now())));
    },
  };
}
