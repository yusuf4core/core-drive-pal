// One area of Metrics: each of its metrics with today’s value, the 7 and 30 day averages, the trend against the
// member’s own 30-day average and the 30-day chart. Private to the member. No share button.
import { AREA_ORDER, areaName, averageLine, metricAbout, metricName, sourcesLabel, todayLine, trendText, type AreaId } from "@4core/core/metrics";
import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { DayChart } from "@/components/metrics/DayChart";
import { useMetrics } from "@/data/metrics";
import { t } from "@/lib/i18n";
import { Card, ChevronLeft, Header, IconButton, Screen, space, Text, useColours } from "@/ui";

export default function MetricAreaScreen() {
  const c = useColours();
  const { area: raw } = useLocalSearchParams<{ area: string }>();
  const area = (AREA_ORDER as ReadonlyArray<string>).includes(raw ?? "") ? (raw as AreaId) : null;
  const { view, energy } = useMetrics();
  const card = view.cards.find((x) => x.area === area) ?? null;

  return (
    <Screen header={<Header title={area ? areaName(area) : t("metrics:title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("metrics:back")} onPress={() => router.back()} />} />}>
      {card?.note ? (
        <Card>
          <Text>{card.note}</Text>
        </Card>
      ) : null}
      {(card?.metrics ?? []).map((s) => {
        const trend = trendText(s.trend);
        return (
          <Card key={s.metric}>
            <View style={{ gap: space.xs }}>
              <Text variant="heading">{metricName(s.metric)}</Text>
              <Text variant="bodyStrong">{todayLine(s, energy)}</Text>
              {[averageLine(s, 7, energy), averageLine(s, 30, energy), trend].filter(Boolean).map((line) => <Text key={line} tone="muted">{line}</Text>)}
            </View>
            <Text variant="label" tone="muted">{t("metrics:chart.title")}</Text>
            <DayChart stats={s} energy={energy} />
            <Text variant="caption" tone="muted">{metricAbout(s.metric)}</Text>
            <Text variant="caption" tone="muted">{sourcesLabel(s.sources)}</Text>
          </Card>
        );
      })}
      {card ? <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("metrics:guidance")}</Text> : null}
    </Screen>
  );
}
