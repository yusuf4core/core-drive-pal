// Development only: the Health Connect screen as members see it, on any phone (iOS included) and any age. Open
// fourcore://dev/health-connect, with &age=16 for under 18 and &status=needs_install or needs_update. Nothing connects.
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { HealthConnectPrimer } from "@/components/HealthConnectPrimer";
import type { HealthConnectStatus } from "@/lib/health-connect";
import { t } from "@/lib/i18n";
import { ChevronLeft, Header, IconButton, Screen, useColours } from "@/ui";

export default function HealthConnectPreview() {
  const c = useColours();
  const q = useLocalSearchParams<{ age?: string; status?: HealthConnectStatus }>();
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen header={<Header title={t("screens:settings.healthConnect.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.connected.back")} onPress={() => router.back()} />} />}>
      <HealthConnectPrimer age={Number(q.age ?? 30)} status={q.status ?? "ready"} onContinue={() => router.back()} onGetApp={() => router.back()} onNotNow={() => router.back()} />
    </Screen>
  );
}
