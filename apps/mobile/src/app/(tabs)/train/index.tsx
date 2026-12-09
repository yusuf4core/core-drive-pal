import { Dumbbell } from "lucide-react-native";
import { EmptyState, Screen, useColours } from "@/ui";

export default function TrainScreen() {
  const c = useColours();
  return (
    <Screen nativeHeader>
      <EmptyState icon={<Dumbbell size={40} color={c.accentText} />} title="Train is on its way" body="Your plan, sessions and cardio land here next." />
    </Screen>
  );
}
