// 4Core Plus on the phone: where the member stands, the store's offer and the sync that logs the store in and out.
// Everything here does nothing while FEATURES.plus is off. Rules and words: packages/core/src/plus.ts.
import { getPlusRow } from "@4core/api";
import { plusKnown, type Answer, type StoreReply } from "@4core/core/plus-offers";
import { isAdultOn, plusEndedOn, plusPeriodOf, plusPrice, type PlusPeriod, type PlusStanding, type Store } from "@4core/core/plus";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { coachStatusKey, usePlusChange } from "@/lib/plus-change";
import { plusOffer, purchasesAvailable, startPurchases, stopPurchases, storePlus, thisStore } from "@/lib/purchases";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
/** What the server row and the store have answered so far (see usePlusStanding). */
export type PlusAnswers = { row: Answer; store: Answer; storeReply: StoreReply };
export const plusKeys = {
  row: (uid: string) => ["plus-row", uid] as const,
  store: (uid: string) => ["plus-store", uid] as const,
  offer: (uid: string) => ["plus-offer", uid] as const,
};

/**
 * The age the store check uses, or null until the profile has loaded: 18 for an adult on the UK date (isAdultOn, the
 * same check as every other Plus rule and the server), else 0. Unknown age is never treated as an adult.
 */
function useStoreAge(): number | null {
  const profile = useProfile().data;
  if (!profile) return null;
  return isAdultOn(profile.date_of_birth, Date.now()) ? 18 : 0;
}

/**
 * Root layout: logs the store in with the Supabase user id for an adult, and out on sign-out or for an under 18. With
 * Plus off nothing runs.
 */
export function usePurchasesSync(): void {
  const uid = useUid();
  const age = useStoreAge();
  const qc = useQueryClient();
  useEffect(() => {
    if (!FEATURES.plus) return;
    if (uid === null) {
      void stopPurchases();
      return;
    }
    if (age === null) return;
    void startPurchases(uid, age).then(() => qc.invalidateQueries({ queryKey: plusKeys.store(uid) }));
  }, [uid, age, qc]);
}

/**
 * Where the member stands, for Profile > Subscription. Null while Plus is off or the profile is loading. `known`: the
 * server row has loaded and the store has answered (plusKnown in core). Until then, and on any error or offline, the
 * standing may read free when it is not: offers must wait for `known` (lib/plus-offers.ts does).
 */
export function usePlusStanding(): { standing: PlusStanding | null; known: PlusAnswers; refresh: () => Promise<void> } {
  const uid = useUid();
  const profile = useProfile().data;
  const adult = profile ? isAdultOn(profile.date_of_birth, Date.now()) : null;
  const on = FEATURES.plus && uid !== null && adult === true;
  const row = useQuery({ queryKey: plusKeys.row(uid ?? "-"), queryFn: () => getPlusRow(db), enabled: on });
  const store = useQuery({ queryKey: plusKeys.store(uid ?? "-"), queryFn: storePlus, enabled: on });
  // The renewal price, as the store states it today (its own string, in the member's currency).
  const offer = useQuery({ queryKey: plusKeys.offer(uid ?? "-"), queryFn: plusOffer, enabled: on, staleTime: 5 * 60_000, retry: false });
  const priceOf = (period: PlusPeriod | null) => (period && offer.data?.ok && offer.data.offer.prices[period] ? plusPrice(period, offer.data.offer.prices[period]) : null);
  const qc = useQueryClient();
  // The store's reply: answered (with Plus or none) or unreachable; nothing yet while it is asked.
  const known: PlusAnswers = { row: row.status, store: store.status, storeReply: store.data ? store.data.reply : null };
  const coachStatus = coachStatusKey(uid ?? "-");
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: plusKeys.row(uid ?? "-") }), qc.invalidateQueries({ queryKey: plusKeys.store(uid ?? "-") })]);
    // After a purchase or restore the coach's daily limit is asked again too (40 with Plus, 10 without).
    await qc.invalidateQueries({ queryKey: coachStatus });
  };
  const standing = standingOf();
  // Plus started or ended on this phone (bought, restored, or expired while the app was open): the coach's limit is
  // asked again. Only answers both the row and the store gave count (plusKnown in core).
  usePlusChange(on ? plusKnown({ ...known, kind: standing?.kind ?? null }) : null, () => void qc.invalidateQueries({ queryKey: coachStatus }));
  return { known, standing, refresh };

  function standingOf(): PlusStanding | null {
    if (!FEATURES.plus || adult === null) return null;
    if (!adult) return { kind: "youth" };
    // The store knows renewal and billing; the server row (written by the webhook) covers a purchase on another phone.
    const s = store.data?.reply === "answered" ? store.data.plus : null;
    if (s?.active) return { kind: "plus", period: s.period, periodEnd: s.periodEnd, willRenew: s.willRenew, billingIssue: s.billingIssue, store: s.store, price: s.store === thisStore ? priceOf(s.period) : null };
    const r = row.data;
    if (r?.active && (!r.periodEnd || Date.parse(r.periodEnd) > Date.now())) {
      const from: Store = r.store === "app_store" ? "app_store" : r.store === "play_store" ? "play" : thisStore;
      const period = plusPeriodOf(r.product);
      // Whether it renews comes from the webhook's events (will_renew), so a plan cancelled on the other store says it ends.
      return { kind: "plus", period, periodEnd: r.periodEnd, willRenew: r.willRenew, billingIssue: false, store: from, price: from === thisStore ? priceOf(period) : null };
    }
    if (!purchasesAvailable()) return { kind: "unavailable" };
    // A former member: when it ended comes only from the row (plusEndedOn); without one, plain free.
    const endedOn = plusEndedOn(r ?? null, Date.now());
    if (endedOn) return { kind: "ended", endedOn };
    return { kind: "free" };
  }
}

/** The store's offer for the paywall (prices in the member's own currency). */
export function usePlusStoreOffer(enabled: boolean) {
  const uid = useUid();
  return useQuery({ queryKey: plusKeys.offer(uid ?? "-"), queryFn: plusOffer, enabled: FEATURES.plus && enabled && uid !== null, staleTime: 5 * 60_000, retry: false });
}
