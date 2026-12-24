// Development only: the Health Connect screen as members see it, on any phone (iOS included) and any age. Open
// fourcore://dev/health-connect, with &age=16 for under 18, &status=needs_install or needs_update, and &confirm=1 for the
// disconnect confirm's words (drawn in a card: the real screen shows them in the system alert). Nothing connects or
// disconnects.
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { HealthConnectPrimer } from "@/components/HealthConnectPrimer";
import type { HealthConnectStatus } from "@/lib/health-connect";
import { t } from "@/lib/i18n";
import { Button, Card, ChevronLeft, Header, IconButton, Screen, Text, useColours } from "@/ui";

export default function HealthConnectPreview() {
  const c = useColours();
  const q = useLocalSearchParams<{ age?: string; status?: HealthConnectStatus; confirm?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen header={<Header title={t("screens:settings.healthConnect.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.connected.back")} onPress={() => router.back()} />} />}>
      {q.confirm ? (
        <Card>
          <Text variant="subheading">{t("screens:settings.healthConnect.disconnectTitle")}</Text>
          <Text>{t("screens:settings.healthConnect.disconnectBody")}</Text>
          <Button label={t("screens:settings.connected.disconnect")} variant="danger" onPress={() => router.back()} />
          <Button label={t("screens:settings.connected.cancel")} variant="ghost" onPress={() => router.back()} />
        </Card>
      ) : (
        <HealthConnectPrimer age={Number(q.age ?? 30)} status={q.status ?? "ready"} onContinue={() => router.back()} onGetApp={() => router.back()} onNotNow={() => router.back()} />
      )}
    </Screen>
  );
}
