// What 4Core reads from Health Connect and why, shown before Android's permission sheet. The list comes from
// healthConnectReasons in core, so it always matches what is asked for: no body fat under 18.
import { healthConnectReasons, type HealthConnectReason } from "@4core/core/activity-sources";
import { View } from "react-native";
import { t } from "@/lib/i18n";
import type { HealthConnectStatus } from "@/lib/health-connect";
import { Button, ListGroup, ListRow, space, Text } from "@/ui";

const LABEL: Record<HealthConnectReason, () => [string, string]> = {
  workouts: () => [t("screens:settings.healthConnect.workouts"), t("screens:settings.healthConnect.workoutsWhy")],
  steps: () => [t("screens:settings.healthConnect.steps"), t("screens:settings.healthConnect.stepsWhy")],
  sleep: () => [t("screens:settings.healthConnect.sleep"), t("screens:settings.healthConnect.sleepWhy")],
  recovery: () => [t("screens:settings.healthConnect.recovery"), t("screens:settings.healthConnect.recoveryWhy")],
  weight: () => [t("screens:settings.healthConnect.weight"), t("screens:settings.healthConnect.weightWhy")],
  bodyFat: () => [t("screens:settings.healthConnect.bodyFat"), t("screens:settings.healthConnect.bodyFatWhy")],
};

type Props = { age: number; status: HealthConnectStatus | "checking"; busy?: boolean; onContinue: () => void; onGetApp: () => void; onNotNow: () => void };

export function HealthConnectPrimer({ age, status, busy = false, onContinue, onGetApp, onNotNow }: Props) {
  const reasons = healthConnectReasons(age);
  const youth = !reasons.includes("bodyFat");
  return (
    <View style={{ gap: space.md }}>
      <Text variant="body" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.healthConnect.lead")}</Text>
      <ListGroup title={t("screens:settings.healthConnect.whatWeRead")}>
        {reasons.map((r) => {
          const [label, why] = LABEL[r]();
          return <ListRow key={r} label={label} detail={why} />;
        })}
      </ListGroup>
      {youth ? <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.healthConnect.youth")}</Text> : null}
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.healthConnect.private")}</Text>
      {status === "ready" || status === "checking" ? (
        <>
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.healthConnect.next")}</Text>
          <Button label={t("screens:settings.healthConnect.continue")} onPress={onContinue} loading={busy} disabled={status === "checking"} />
        </>
      ) : status === "unavailable" ? (
        <Text variant="body" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.healthConnect.unavailable")}</Text>
      ) : (
        <>
          <Text variant="body" style={{ paddingHorizontal: space.xs }}>{t(status === "needs_update" ? "screens:settings.healthConnect.needsUpdate" : "screens:settings.healthConnect.needsInstall")}</Text>
          <Button label={t(status === "needs_update" ? "screens:settings.healthConnect.updateIt" : "screens:settings.healthConnect.getIt")} onPress={onGetApp} />
        </>
      )}
      <Button label={t("screens:settings.healthConnect.notNow")} variant="ghost" onPress={onNotNow} />
    </View>
  );
}
