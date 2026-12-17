import { t } from "@/lib/i18n";
import { TabStack } from "@/components/TabStack";

export default function TodayLayout() {
  return <TabStack title={t("screens:tabs.todayLayout.today")} />;
}
