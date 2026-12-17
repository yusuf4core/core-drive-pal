// Notifications: a switch for each kind and quiet hours. Saved now; sending comes with push in an update.
import { t as tx } from "@/lib/i18n";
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
    <Screen header={<Header title={tx("screens:settings.notifications.notifications")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={tx("screens:settings.notifications.back")} onPress={() => router.back()} />} />}>
      <ListGroup title={tx("screens:settings.notifications.sendMe")}>
        {NOTIFICATION_TYPES.map((t) => (
          <ListRow key={t.id} label={t.label} detail={t.detail} toggle={{ value: n[t.id], onChange: (v) => set({ [t.id]: v }) }} />
        ))}
      </ListGroup>
      <ListGroup title={tx("screens:settings.notifications.quietHours")}>
        <ListRow label={tx("screens:settings.notifications.quietHours")} detail={tx("screens:settings.notifications.nothingArrivesInTheseHours")} toggle={{ value: n.quietHours, onChange: (v) => set({ quietHours: v }) }} />
        {n.quietHours ? (
          <>
            <ListRow label={tx("screens:settings.notifications.from")} value={n.quietStart} onPress={() => pickFrom(tx("screens:settings.notifications.quietFrom"), STARTS, (t) => t, (t) => set({ quietStart: t }))} />
            <ListRow label={tx("screens:settings.notifications.until")} value={n.quietEnd} onPress={() => pickFrom(tx("screens:settings.notifications.quietUntil"), ENDS, (t) => t, (t) => set({ quietEnd: t }))} />
          </>
        ) : null}
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{tx("screens:settings.notifications.yourChoicesAreSavedNow")}</Text>
    </Screen>
  );
}
