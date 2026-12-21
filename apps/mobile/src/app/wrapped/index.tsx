// 4Core Wrapped: last month in story cards, opened from Profile. No XP for opening or sharing it.
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { StoryLoading } from "@/components/recap/StoryLoading";
import { StoryViewer } from "@/components/recap/StoryViewer";
import { useWrapped } from "@/data/recap";

export default function WrappedScreen() {
  const q = useWrapped();
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (!q.story) return <StoryLoading title={t("recap:screen.wrappedTitle")} error={q.error} onRetry={q.retry} onClose={close} />;
  return <StoryViewer story={q.story} kind="month" strava={q.strava} onClose={close} />;
}
