import { t } from "@/lib/i18n";
import { TabStack } from "@/components/TabStack";
import { TodayHeaderEnd } from "@/components/inbox/TodayHeader";
import { FEATURES } from "@/lib/features";

export default function TodayLayout() {
  // Two proposals for the owner, each behind its own flag: the bell (the notifications inbox) and the level as words,
  // both beside the streak. With both off, Today is as before.
  if (FEATURES.notificationsInbox || FEATURES.headerLevel) {
    return <TabStack title={t("screens:tabs.todayLayout.today")} right={() => <TodayHeaderEnd bell={FEATURES.notificationsInbox} level={FEATURES.headerLevel} />} />;
  }
  return <TabStack title={t("screens:tabs.todayLayout.today")} />;
}
