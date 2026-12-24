// The 4Core Plus offers as they sit on real screens: each draws a card from PlusOfferCard.tsx with its words from core
// and the way to the paywall. Each is rendered only where usePlusOffer (lib/plus-offers.ts) said yes. The drawing
// itself takes props alone, so the development preview draws the same cards without this file.
import { coachLimitOffer, PREVIEW_FEATURE, storyOffer, streakFreezeOffer, type PlusPreviewId } from "@4core/core/plus-offers";
import { router } from "expo-router";
import { PlusMark } from "./PlusMark";
import { PlusOfferCard } from "./PlusOfferCard";

export const openPaywall = (feature?: string) => router.push(feature ? { pathname: "/plus", params: { feature } } : "/plus");
export const openPreviewPaywall = (id: PlusPreviewId) => openPaywall(PREVIEW_FEATURE[id]);

/** Under the coach's line at the free limit. */
export function CoachPlusCard({ onNotNow }: { onNotNow: () => void }) {
  const o = coachLimitOffer();
  return <PlusOfferCard line={o.line} seePlus={o.seePlus} notNow={o.notNow} mark={<PlusMark height={18} />} onSeePlus={() => openPaywall("aiUses")} onNotNow={onNotNow} />;
}

/** On the last card of the weekly recap and Wrapped: one quiet line and two small buttons, no card. */
export function StoryPlusCard({ onNotNow }: { onNotNow: () => void }) {
  const o = storyOffer();
  return <PlusOfferCard quiet line={o.line} seePlus={o.seePlus} notNow={o.notNow} mark={<PlusMark height={14} />} onSeePlus={() => openPaywall()} onNotNow={onNotNow} />;
}

/** Where the streak sheet says today still needs doing, once streak freezes are built. */
export function StreakPlusCard({ onNotNow }: { onNotNow: () => void }) {
  const o = streakFreezeOffer();
  return <PlusOfferCard line={o.line} seePlus={o.seePlus} notNow={o.notNow} mark={<PlusMark height={18} />} onSeePlus={() => openPaywall("streakFreezes")} onNotNow={onNotNow} />;
}
