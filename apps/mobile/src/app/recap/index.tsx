// The weekly recap: last week in story cards, opened from Profile. No XP for opening or sharing it.
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { StoryLoading } from "@/components/recap/StoryLoading";
import { StoryViewer } from "@/components/recap/StoryViewer";
import { useWeeklyRecap } from "@/data/recap";

export default function WeeklyRecapScreen() {
  const q = useWeeklyRecap();
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!q.story) return <StoryLoading title={t("recap:screen.recapTitle")} error={q.error} onRetry={q.retry} onClose={close} />;
  return <StoryViewer story={q.story} kind="week" strava={q.strava} onClose={close} />;
}
