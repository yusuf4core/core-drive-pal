import { t } from "@/lib/i18n";
import { TabStack } from "@/components/TabStack";

export default function SquadLayout() {
  return <TabStack title={t("screens:tabs.squadLayout.squad")} />;
}
