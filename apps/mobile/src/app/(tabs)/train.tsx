import { Dumbbell } from "lucide-react-native";
import { TabHeader } from "@/components/TabHeader";
import { EmptyState, Screen, useColours } from "@/ui";

export default function TrainScreen() {
  const c = useColours();
  return (
    <Screen header={<TabHeader title="Train" />}>
      <EmptyState icon={<Dumbbell size={40} color={c.accentText} />} title="Train is on its way" body="Your plan, sessions and cardio land here next." />
    </Screen>
  );
}
