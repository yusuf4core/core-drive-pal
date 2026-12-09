import { Droplet, Dumbbell, ScanLine, Utensils } from "lucide-react-native";
import { ListGroup, ListRow, Sheet, useColours, useToast } from "@/ui";

type Props = { visible: boolean; onClose: () => void };

/** What + Log opens. Each entry is a placeholder until its logger is built. */
export function LogSheet({ visible, onClose }: Props) {
  const c = useColours();
  const toast = useToast();
  const soon = () => {
    onClose();
    toast("Coming soon.");
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Log">
      <ListGroup>
        <ListRow label="Food" detail="Meals and snacks" icon={<Utensils size={22} color={c.core.energy} />} onPress={soon} />
        <ListRow label="Water" detail="Add a glass or a bottle" icon={<Droplet size={22} color={c.core.hydration} />} onPress={soon} />
        <ListRow label="Workout" detail="Start or log a session" icon={<Dumbbell size={22} color={c.core.performance} />} onPress={soon} />
        <ListRow label="Scan a can" detail="Earn points" icon={<ScanLine size={22} color={c.accentText} />} onPress={soon} />
      </ListGroup>
    </Sheet>
  );
}
