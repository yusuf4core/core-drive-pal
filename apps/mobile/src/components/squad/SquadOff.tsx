import { Users } from "lucide-react-native";
import { useUpdateSettings } from "@/data/progress";
import { EmptyState, useColours, useToast } from "@/ui";

/** Squad is off: what turning it on means, and one button. */
export function SquadOff() {
  const c = useColours();
  const toast = useToast();
  const update = useUpdateSettings();
  return (
    <EmptyState
      icon={<Users size={40} color={c.accentText} />}
      title="Squad is off"
      body="Nobody can find you or add you. If you turn it on, friends see your first name, username, photo, streak, level, league and weekly XP. Others in your league see your username. Never your food, body or health."
      action={{ label: "Turn on Squad", onPress: () => update.mutate({ squad_on: true }, { onError: () => toast("Could not save. Check your connection.", "error") }) }}
    />
  );
}
