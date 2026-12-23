import { t } from "@/lib/i18n";
import { TabStack } from "@/components/TabStack";
import { TodayHeaderEnd, TodayHeaderStart } from "@/components/inbox/TodayHeader";
import { FEATURES } from "@/lib/features";

export default function TodayLayout() {
  // The notifications inbox proposal: the bell beside the coach, the level beside the streak. Off, Today is as before.
  if (FEATURES.notificationsInbox) return <TabStack title={t("screens:tabs.todayLayout.today")} left={() => <TodayHeaderStart />} right={() => <TodayHeaderEnd />} />;
  return <TabStack title={t("screens:tabs.todayLayout.today")} />;
}
