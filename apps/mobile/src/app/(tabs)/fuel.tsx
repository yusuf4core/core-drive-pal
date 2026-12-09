import { Utensils } from "lucide-react-native";
import { TabHeader } from "@/components/TabHeader";
import { EmptyState, Screen, useColours } from "@/ui";

export default function FuelScreen() {
  const c = useColours();
  return (
    <Screen header={<TabHeader title="Fuel" />}>
      <EmptyState icon={<Utensils size={40} color={c.accentText} />} title="Fuel is on its way" body="Food, water and caffeine tracking lands here next." />
    </Screen>
  );
}
