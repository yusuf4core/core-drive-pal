// One area of Metrics: each of its metrics with today’s value, the 7 and 30 day averages, the trend against the
// member’s own 30-day average and the 30-day chart. Private to the member. No share button.
import { AREA_ORDER, areaName, averageLine, metricAbout, metricName, todayLine, trendText, type AreaId } from "@4core/core/metrics";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { DayChart } from "@/components/metrics/DayChart";
import { useMetrics } from "@/data/metrics";
import { t } from "@/lib/i18n";
import { Bone, Card, ChevronLeft, EmptyState, Header, IconButton, ListGroup, ListRow, radius, Screen, space, Text, useColours } from "@/ui";

export default function MetricAreaScreen() {
  const c = useColours();
  const { area: raw } = useLocalSearchParams<{ area: string }>();
  const area = (AREA_ORDER as ReadonlyArray<string>).includes(raw ?? "") ? (raw as AreaId) : null;
  const { view, energy, sources, lost, status, refresh } = useMetrics();
  const card = view.cards.find((x) => x.area === area) ?? null;
  const lostDetail = card?.metrics.map((s) => lost(s.sources)).find(Boolean) ?? null;
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  return (
    <Screen header={<Header title={area ? areaName(area) : t("metrics:title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("metrics:back")} onPress={() => router.back()} />} />} refreshing={refreshing} onRefresh={onRefresh}>
      {status.show === "loading" ? (
        <Bone height={420} radius={radius.card} />
      ) : status.show === "error" ? (
        <Text tone="danger">{t("metrics:couldNotLoad")}</Text>
      ) : !card ? (
        <EmptyState title={t("metrics:empty.title")} body={t("metrics:detail.none")} action={{ label: t("metrics:detail.backToMetrics"), onPress: () => (router.canGoBack() ? router.back() : router.replace("/metrics")) }} />
      ) : (
        <>
          {status.syncFailed ? <Text tone="muted">{t("metrics:syncFailed")}</Text> : null}
          {card.note ? (
            <Card>
              <Text>{card.note}</Text>
            </Card>
          ) : null}
          {card.metrics.map((s) => {
            const trend = trendText(s.trend);
            return (
              <Card key={s.metric}>
                <View style={{ gap: space.xs }}>
                  <Text variant="heading">{metricName(s.metric)}</Text>
                  <Text variant="bodyStrong">{todayLine(s, energy)}</Text>
                  {[averageLine(s, 7, energy), averageLine(s, 30, energy), trend].filter(Boolean).map((line) => <Text key={line} tone="muted">{line}</Text>)}
                </View>
                <DayChart stats={s} energy={energy} />
                <Text variant="caption" tone="muted">{metricAbout(s.metric)}</Text>
                <Text variant="caption" tone="muted">{sources(s.sources)}</Text>
              </Card>
            );
          })}
          {/* A lost connection is one tap from being connected again. */}
          {lostDetail ? (
            <ListGroup>
              <ListRow label={t("metrics:empty.button")} detail={lostDetail} onPress={() => router.push("/settings/connected")} />
            </ListGroup>
          ) : null}
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("metrics:guidance")}</Text>
        </>
      )}
    </Screen>
  );
}
