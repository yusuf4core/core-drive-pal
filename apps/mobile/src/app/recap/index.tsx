// The weekly recap: last week in story cards, opened from Profile. No XP for opening or sharing it.
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { useState } from "react";
import { StoryPlusCard } from "@/components/plus/PlusOffers";
import { usePlusOffer } from "@/lib/plus-offers";
import { StoryLoading } from "@/components/recap/StoryLoading";
import { StoryViewer } from "@/components/recap/StoryViewer";
import { useWeeklyRecap } from "@/data/recap";

export default function WeeklyRecapScreen() {
  const q = useWeeklyRecap();
  // A quiet 4Core Plus mention on the last card, once it is reached (plus-offers.ts decides).
  const [atEnd, setAtEnd] = useState(false);
  const plus = usePlusOffer("recapLast", atEnd);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!q.story) return <StoryLoading title={t("recap:screen.recapTitle")} error={q.error} onRetry={q.retry} onClose={close} />;
  return <StoryViewer story={q.story} kind="week" onClose={close} onReachEnd={() => setAtEnd(true)} lastCardOffer={plus.show ? <StoryPlusCard onNotNow={plus.notNow} /> : null} />;
}
