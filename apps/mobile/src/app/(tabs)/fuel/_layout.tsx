import { t } from "@/lib/i18n";
import { TabStack } from "@/components/TabStack";

export default function FuelLayout() {
  return <TabStack title={t("screens:tabs.fuelLayout.fuel")} />;
}
