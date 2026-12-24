// The part of usePlusOffer that decides, records and draws, given what the phone knows. It imports only React and
// core, so the component tests run it as the app does (tests/components/plus-offer.test.tsx). usePlusOffer in
// lib/plus-offers.ts gathers the member, the standing, the store's reply, where they are and the saved list, and hands
// them here. The rules are all in core (packages/core/src/plus-offers.ts).
import { decideAndRecord, dismissPlusPrompt, holdsTodaysPrompt, isUnrequested, plusKnown, plusOfferDecision, type Answer, type PlusEntry, type PlusOfferInput, type PlusWhere, type PromptRecord, type StoreReply } from "@4core/core/plus-offers";
import { isLoggingRoute } from "@4core/core/play-fair";
import { ukDate } from "@4core/core/time-zones";
import { useEffect } from "react";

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
  /** The saved prompt list as drawn, and whose it is. */
  list: { uid: string | null; history: PromptRecord[]; loaded: boolean };
  /** The saved prompt list as it is at this moment (it may have changed since the screen drew). */
  latest: () => PromptRecord[];
  save: (history: PromptRecord[]) => void;
  now: () => number;
};

/**
 * `when`: the entry point's own condition (the coach at its free limit). False hides it and records nothing.
 * `visible`: whether it is on screen now (default: `when`). An unrequested entry is decided and recorded in one step
 * (decideAndRecord) the moment it is visible, and drawn only once it holds today's record, so on any day only one
 * unrequested entry ever shows. The recap and Wrapped draw their last card's mention before it is reached (off screen,
 * so nothing moves when the card lands) and record it as it comes on screen.
 */
export function usePlusOfferFrom(entry: PlusEntry, c: PlusOfferContext, when = true, visible = when): PlusOffer {
  // Known only once the server row has loaded and the store has answered, with Plus or with none (plusKnown).
  const hasPlus = plusKnown({ ...c.answers, kind: c.kind });
  const ready = c.whereKnown && c.list.loaded && c.list.uid === c.uid && c.uid !== null;
  // The UK date at the moment of deciding: a screen left open past midnight decides against the new day.
  const input = (history: PromptRecord[]): PlusOfferInput => ({ flagOn: c.flagOn, adult: c.adult, hasPlus, where: c.where, history, today: ukDate(c.now()) });
  const now = input(c.list.history);
  const eligible = when && ready && plusOfferDecision(entry, now).show;
  const unrequested = isUnrequested(entry);
  const holds = unrequested && ready && when && holdsTodaysPrompt(entry, now);
  useEffect(() => {
    if (!unrequested || !eligible || !visible || holds || !c.uid) return;
    // Against the list as it is at this moment, not as it was when this screen drew.
    const r = decideAndRecord(entry, input(c.latest()));
    if (r.show) c.save(r.history);
  });
  const show = unrequested ? holds || (eligible && !visible) : eligible;
  return {
    show,
    notNow: () => {
      if (c.uid) c.save(dismissPlusPrompt(c.latest(), entry, ukDate(c.now())));
    },
  };
}
