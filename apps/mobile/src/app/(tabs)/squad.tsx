import { Users } from "lucide-react-native";
import { TabHeader } from "@/components/TabHeader";
import { EmptyState, Screen, useColours } from "@/ui";

export default function SquadScreen() {
  const c = useColours();
  return (
    <Screen header={<TabHeader title="Squad" />}>
      <EmptyState icon={<Users size={40} color={c.accentText} />} title="Squad is on its way" body="Friends, groups and leagues land here next." />
    </Screen>
  );
}
