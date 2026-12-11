import { Users } from "lucide-react-native";
import { HowLink } from "@/components/HowLink";
import { EmptyState, Screen, useColours } from "@/ui";

export default function SquadScreen() {
  const c = useColours();
  return (
    <Screen nativeHeader>
      <EmptyState icon={<Users size={40} color={c.accentText} />} title="Squad is on its way" body="Friends, groups and leagues land here next." />
      <HowLink topic="leagues" centred />
    </Screen>
  );
}
