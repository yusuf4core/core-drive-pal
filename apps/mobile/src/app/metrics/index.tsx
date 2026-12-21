// Metrics: one card per area the member has readings for (Sleep, Recovery, Activity, Heart). Private to the member:
// nothing here is shared, sent to Squad or to an AI, and it changes no ring, XP or league. The rules are core metrics.ts.
import { areaName, sourcesLabel, todayLine, trendText, type AreaCard } from "@4core/core/metrics";
import type { EnergyUnit } from "@4core/core/units";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useMetrics } from "@/data/metrics";
import { t } from "@/lib/i18n";
import { Bone, Card, ChevronLeft, ChevronRight, EmptyState, Header, IconButton, Screen, space, Text, useColours } from "@/ui";

function AreaCardView({ card, energy }: { card: AreaCard; energy: EnergyUnit }) {
  const c = useColours();
  const line = todayLine(card.headline, energy);
  const trend = trendText(card.headline.trend);
  const source = sourcesLabel(card.headline.sources);
  return (
    <Card
      onPress={() => router.push({ pathname: "/metrics/[area]", params: { area: card.area } })}
      accessibilityLabel={[areaName(card.area), line, trend, card.note, source, t("metrics:detail.open")].filter(Boolean).join(". ")}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
        <Text variant="heading">{areaName(card.area)}</Text>
        <ChevronRight size={20} color={c.textMuted} />
      </View>
      <View style={{ gap: space.xs }}>
        <Text variant="bodyStrong">{line}</Text>
        {trend ? <Text tone="muted">{trend}</Text> : null}
        {card.note ? <Text>{card.note}</Text> : null}
      </View>
      <Text variant="caption" tone="muted">{source}</Text>
    </Card>
  );
}

export default function MetricsScreen() {
  const c = useColours();
  const { view, energy, loading, error, refetch } = useMetrics();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };
  const connect = { label: t("metrics:empty.button"), onPress: () => router.push("/settings/connected") };

  return (
    <Screen header={<Header title={t("metrics:title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("metrics:back")} onPress={() => router.back()} />} />} refreshing={refreshing} onRefresh={refresh}>
      <Text tone="muted">{t("metrics:onlyYou")}</Text>
      {loading ? (
        <View style={{ gap: space.lg }}>{[0, 1].map((i) => <Bone key={i} height={140} radius={28} />)}</View>
      ) : error ? (
        <Text tone="danger">{t("metrics:couldNotLoad")}</Text>
      ) : view.state === "empty" ? (
        <EmptyState title={t("metrics:empty.title")} body={t("metrics:empty.body")} action={connect} />
      ) : view.state === "waiting" ? (
        <EmptyState title={t("metrics:waiting.title")} body={t("metrics:waiting.body")} action={connect} />
      ) : (
        <>
          {view.cards.map((card) => <AreaCardView key={card.area} card={card} energy={energy} />)}
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("metrics:guidance")}</Text>
        </>
      )}
    </Screen>
  );
}
