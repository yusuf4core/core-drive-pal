import { t } from "@/lib/i18n";
import { TabStack } from "@/components/TabStack";

export default function TrainLayout() {
  return <TabStack title={t("screens:tabs.trainLayout.train")} />;
}
