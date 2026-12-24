// The coach push rows on the Notifications screen: Morning plan, Workout reminders (with the time) and Streak at risk.
// Each is off until the member turns it on, which is the moment the phone asks for permission (after the one-line
// primer). They take the place of the earlier Workout reminders and Streak at risk rows, which sent nothing, once the
// account has the columns. Under 18s get the same rows on the same opt-in: none of these is social, messaging or an offer.
// With a switch on and push permission off, one row says nothing will arrive and how to fix it; a time inside quiet
// hours says so too. The rules are packages/core/src/coach-push.ts.
import { t as tx } from "@/lib/i18n";
import { COACH_REPLACES, coachPermissionNote, reminderInQuiet, reminderTime, SESSION_TIME_CHOICES, streakInQuiet, usualReminder, type CoachSwitches } from "@4core/core/coach-push";
import type { NotificationType } from "@4core/core/preferences";
import type { ReactNode } from "react";
import { Linking } from "react-native";
import { pickFrom } from "@/app/settings/training";
import { useCoachPushes, useSaveCoachPushes, useTrainingTimeSlot } from "@/data/coach-pushes";
import { haptic } from "@/lib/haptics";
import { usePrefs } from "@/lib/prefs";
import { askForCoachPush, usePushPermission } from "@/lib/push";
import { ListRow } from "@/ui";

const USUAL = "usual";

/** The rows to put first in the Send me group, whether an earlier row is now replaced by one of them, and the caption. */
export function useCoachPushRows(): { rows: ReactNode[]; replaces: (type: NotificationType) => boolean; caption: string | null } {
  const coach = useCoachPushes().data;
  const slot = useTrainingTimeSlot().data ?? null;
  const save = useSaveCoachPushes();
  const quiet = usePrefs().notifications;
  const { permission, recheck } = usePushPermission();
  if (!coach?.available) return { rows: [], replaces: () => false, caption: null };

  const set = (change: Partial<CoachSwitches>) => {
    haptic.selection();
    save.mutate(change);
  };
  const toggle = (type: "digest" | "session" | "streak", on: boolean) => {
    set({ [type]: on });
    if (on) void askForCoachPush().finally(recheck);
  };
  // “Usual time” only when the member answered “When do you usually train?”; otherwise just the time.
  const usual = usualReminder(slot);
  const usualLabel = usual.fromAnswer ? tx("notifications:coach.settings.usual", { time: usual.time }) : usual.time;
  const current = coach.sessionTime ?? USUAL;
  const timeLabel = (o: string) => (o === USUAL ? usualLabel : o);
  const pickLabel = (o: string) => (o === current ? tx("notifications:coach.settings.current", { choice: timeLabel(o) }) : timeLabel(o));
  const inQuiet = tx("notifications:coach.settings.inQuiet");

  const rows: ReactNode[] = [
    <ListRow key="coach-digest" label={tx("notifications:coach.settings.digest")} detail={tx("notifications:coach.settings.digestDetail")} toggle={{ value: coach.digest, onChange: (v) => toggle("digest", v) }} />,
    <ListRow key="coach-session" label={tx("notifications:coach.settings.session")} detail={tx("notifications:coach.settings.sessionDetail")} toggle={{ value: coach.session, onChange: (v) => toggle("session", v) }} />,
  ];
  if (coach.session) {
    const quietTime = reminderInQuiet(reminderTime(coach, slot), quiet);
    rows.push(
      <ListRow
        key="coach-time"
        label={tx("notifications:coach.settings.time")}
        {...(quietTime ? { detail: inQuiet } : {})}
        value={timeLabel(current)}
        onPress={() => pickFrom(tx("notifications:coach.settings.time"), [USUAL, ...SESSION_TIME_CHOICES], pickLabel, (o) => set({ sessionTime: o === USUAL ? null : o }))}
      />,
    );
  }
  const quietStreak = coach.streak && streakInQuiet(quiet);
  rows.push(<ListRow key="coach-streak" label={tx("notifications:coach.settings.streak")} detail={quietStreak ? inQuiet : tx("notifications:coach.settings.streakDetail")} toggle={{ value: coach.streak, onChange: (v) => toggle("streak", v) }} />);

  // A switch on while the phone will not show pushes: say so, and offer the way to turn them on.
  const note = coachPermissionNote(permission, coach);
  if (note) {
    rows.push(
      <ListRow
        key="coach-permission"
        label={tx(note === "settings" ? "notifications:coach.settings.openSettings" : "notifications:coach.settings.turnOn")}
        detail={tx("notifications:coach.settings.permissionOff")}
        onPress={() => (note === "settings" ? void Linking.openSettings() : void askForCoachPush().finally(recheck))}
      />,
    );
  }
  return { rows, replaces: (type) => COACH_REPLACES.includes(type), caption: tx("notifications:coach.settings.atMost") };
}
