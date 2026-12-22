// The coach push rows on the Notifications screen: Morning plan, Workout reminders (with the time) and Streak at risk.
// Each is off until the member turns it on, which is the moment the phone asks for permission (after the one-line
// primer). They take the place of the earlier Workout reminders and Streak at risk rows, which sent nothing, once the
// account has the columns. Under 18s get the same rows on the same opt-in: none of these is social, messaging or an offer.
// The rules are packages/core/src/coach-push.ts.
import { t as tx } from "@/lib/i18n";
import { reminderTime, SESSION_TIME_CHOICES, type CoachSwitches } from "@4core/core/coach-push";
import type { NotificationType } from "@4core/core/preferences";
import type { ReactNode } from "react";
import { pickFrom } from "@/app/settings/training";
import { useCoachPushes, useSaveCoachPushes, useTrainingTimeSlot } from "@/data/coach-pushes";
import { haptic } from "@/lib/haptics";
import { askForCoachPush } from "@/lib/push";
import { ListRow } from "@/ui";

/** The earlier rows these replace. */
const REPLACED: readonly NotificationType[] = ["workoutReminders", "streakAtRisk"];
const USUAL = "usual";

/** The rows to put first in the Send me group, and whether an earlier row is now replaced by one of them. */
export function useCoachPushRows(): { rows: ReactNode[]; replaces: (type: NotificationType) => boolean } {
  const coach = useCoachPushes().data;
  const slot = useTrainingTimeSlot().data ?? null;
  const save = useSaveCoachPushes();
  if (!coach?.available) return { rows: [], replaces: () => false };

  const set = (change: Partial<CoachSwitches>) => {
    haptic.selection();
    save.mutate(change);
  };
  const toggle = (type: "digest" | "session" | "streak", on: boolean) => {
    set({ [type]: on });
    if (on) void askForCoachPush();
  };
  const usual = reminderTime({ sessionTime: null }, slot);
  const timeLabel = (o: string) => (o === USUAL ? tx("notifications:coach.settings.usual", { time: usual }) : o);
  const rows: ReactNode[] = [
    <ListRow key="coach-digest" label={tx("notifications:coach.settings.digest")} detail={tx("notifications:coach.settings.digestDetail")} toggle={{ value: coach.digest, onChange: (v) => toggle("digest", v) }} />,
    <ListRow key="coach-session" label={tx("notifications:coach.settings.session")} detail={tx("notifications:coach.settings.sessionDetail")} toggle={{ value: coach.session, onChange: (v) => toggle("session", v) }} />,
  ];
  if (coach.session) {
    rows.push(
      <ListRow
        key="coach-time"
        label={tx("notifications:coach.settings.time")}
        value={timeLabel(coach.sessionTime ?? USUAL)}
        onPress={() => pickFrom(tx("notifications:coach.settings.time"), [USUAL, ...SESSION_TIME_CHOICES], timeLabel, (o) => set({ sessionTime: o === USUAL ? null : o }))}
      />,
    );
  }
  rows.push(<ListRow key="coach-streak" label={tx("notifications:coach.settings.streak")} detail={tx("notifications:coach.settings.streakDetail")} toggle={{ value: coach.streak, onChange: (v) => toggle("streak", v) }} />);
  return { rows, replaces: (type) => REPLACED.includes(type) };
}
