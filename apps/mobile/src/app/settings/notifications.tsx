// Notifications: a switch for each kind and quiet hours, saved on the account. The push-send function checks them at
// send time. Turning one on is the moment to ask the phone for permission (askForPush, after a one-line primer).
// Under 18s see social and messaging switches off until they turn one on themselves, and never see news and offers.
// While the phone has notifications off for 4Core, the first row says so and offers the way to turn them on: the
// rest timer and runs use them too, so it shows whatever the switches say (notificationsOffNote in core).
import { t as tx } from "@/lib/i18n";
import { accountHasSwitch, NOTIFICATION_TYPES, type NotificationType } from "@4core/core/preferences";
import { notificationsOffLine, notificationsOffNote } from "@4core/core/outside-app";
import { chooseSwitch, switchOn } from "@4core/core/push";
import { router } from "expo-router";
import { Linking, Platform } from "react-native";
import { useProfile } from "@/data/queries";
import { haptic } from "@/lib/haptics";
import { setPrefs, useAccountColumns, usePrefs } from "@/lib/prefs";
import { askForPush, usePushPermission } from "@/lib/push";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours } from "@/ui";
import { pickFrom } from "./training";
import { useCoachPushRows } from "@/components/settings/CoachPushRows";

const hours = (from: number, count: number) => Array.from({ length: count }, (_, i) => `${String((from + i) % 24).padStart(2, "0")}:00`);
const STARTS = hours(19, 7);
const ENDS = hours(5, 6);

export default function NotificationsScreen() {
  const c = useColours();
  // Morning plan, Workout reminders and Streak at risk: first in Send me, once the account has them.
  const coach = useCoachPushRows();
  const n = usePrefs().notifications;
  const minor = (useProfile().data?.age_band ?? null) === "16-17";
  const set = (patch: Partial<typeof n>) => {
    haptic.selection();
    setPrefs({ notifications: patch });
  };
  const { permission, recheck } = usePushPermission();
  const off = notificationsOffNote(permission);
  const toggle = (type: NotificationType, on: boolean) => {
    set(chooseSwitch(n, type, on, minor));
    if (on) void askForPush("settings", type).finally(recheck);
  };
  // A newer switch shows once the account has its column, so the row never claims to be saved where it cannot be.
  const columns = useAccountColumns();
  const types = NOTIFICATION_TYPES.filter((type) => !(minor && type.id === "newsOffers") && accountHasSwitch(type.id, columns));
  return (
    <Screen header={<Header title={tx("screens:settings.notifications.notifications")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={tx("screens:settings.notifications.back")} onPress={() => router.back()} />} />}>
      {off ? (
        <ListGroup>
          <ListRow
            label={tx(off === "settings" ? "notifications:phoneOff.openSettings" : "notifications:phoneOff.turnOn")}
            detail={notificationsOffLine(Platform.OS)}
            detailWhole
            onPress={() => (off === "settings" ? void Linking.openSettings() : void askForPush("settings").finally(recheck))}
          />
        </ListGroup>
      ) : null}
      <ListGroup title={tx("screens:settings.notifications.sendMe")}>
        {coach.rows}
        {types.filter((type) => !coach.replaces(type.id)).map((type) => (
          <ListRow key={type.id} label={type.label} detail={type.detail} toggle={{ value: switchOn(type.id, n, minor), onChange: (v) => toggle(type.id, v) }} />
        ))}
      </ListGroup>
      {coach.caption ? <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{coach.caption}</Text> : null}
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
