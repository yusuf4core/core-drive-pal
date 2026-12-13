// Notifications: a switch for each kind and quiet hours. Saved now; sending comes with push in an update.
import { NOTIFICATION_TYPES } from "@4core/core/preferences";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { haptic } from "@/lib/haptics";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours } from "@/ui";
import { pickFrom } from "./training";

const hours = (from: number, count: number) => Array.from({ length: count }, (_, i) => `${String((from + i) % 24).padStart(2, "0")}:00`);
const STARTS = hours(19, 7);
const ENDS = hours(5, 6);

export default function NotificationsScreen() {
  const c = useColours();
  const n = usePrefs().notifications;
  const set = (patch: Partial<typeof n>) => {
    haptic.selection();
    setPrefs({ notifications: patch });
  };
  return (
    <Screen header={<Header title="Notifications" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Send me">
        {NOTIFICATION_TYPES.map((t) => (
          <ListRow key={t.id} label={t.label} detail={t.detail} toggle={{ value: n[t.id], onChange: (v) => set({ [t.id]: v }) }} />
        ))}
      </ListGroup>
      <ListGroup title="Quiet hours">
        <ListRow label="Quiet hours" detail="Nothing arrives in these hours" toggle={{ value: n.quietHours, onChange: (v) => set({ quietHours: v }) }} />
        {n.quietHours ? (
          <>
            <ListRow label="From" value={n.quietStart} onPress={() => pickFrom("Quiet from", STARTS, (t) => t, (t) => set({ quietStart: t }))} />
            <ListRow label="Until" value={n.quietEnd} onPress={() => pickFrom("Quiet until", ENDS, (t) => t, (t) => set({ quietEnd: t }))} />
          </>
        ) : null}
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Your choices are saved now. Notifications start arriving in an update.</Text>
    </Screen>
  );
}
