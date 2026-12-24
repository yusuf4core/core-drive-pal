// Diet as a sheet over Log food (X10 stage 1), from the line under the ideas. Behind FEATURES.dietSetting: while it is
// off this route is not there.
import { t } from "@/lib/i18n";
import { Redirect } from "expo-router";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { FEATURES } from "@/lib/features";
import { AccountDietPicker } from "../settings/diet";

export default function DietSheet() {
  if (!FEATURES.dietSetting) return <Redirect href="/" />;
  return (
    <SheetScreen title={t("diet:title")}>
      <AccountDietPicker />
    </SheetScreen>
  );
}
