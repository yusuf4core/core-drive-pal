// The combined card after a session: everyone's time, distance and their activity's own measure (pace, speed, per
// 100 m or split per 500 m). Strava data is never shown, and no one's route is.
import { t } from "@/lib/i18n";
import { sessionTitle, summaryLines, type SummaryRow } from "@4core/core/together";
import { View } from "react-native";
import { useUnits } from "@/lib/prefs";
import { Card, space, Text, useColours } from "@/ui";

export function SummaryCard({ rows, label }: { rows: SummaryRow[]; label: string | null }) {
  const c = useColours();
  const unit = useUnits().distance;
  const lines = summaryLines(rows, unit);
  return (
    <Card style={{ padding: space.lg, gap: space.md }}>
      <View style={{ gap: space.xxs }}>
        <Text variant="caption" tone="muted">{label ?? t("screens:together.summaryCard.trainingTogether")}</Text>
        <Text variant="title">{sessionTitle(rows.map((r) => r.activity))}</Text>
      </View>
      {lines.map((l, i) => (
        <View key={`${l.name}-${i}`} style={{ gap: space.xxs, paddingTop: i ? space.md : 0, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.sm, flexWrap: "wrap" }}>
            <Text variant="bodyStrong">{l.name}</Text>
            <Text tone="muted">{l.activity}</Text>
          </View>
          {l.note ? (
            <Text variant="caption" tone="muted">{l.note}</Text>
          ) : (
            <View style={{ flexDirection: "row", gap: space.lg, flexWrap: "wrap" }}>
              <Stat label={t("screens:together.summaryCard.time")} value={l.time} />
              {l.distance && <Stat label={t("screens:together.summaryCard.distance")} value={l.distance} />}
              {l.measure && <Stat label={l.measure.label} value={l.measure.value} />}
            </View>
          )}
        </View>
      ))}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <View style={{ minWidth: 72 }}>
      <Text variant="caption" tone="muted">{label}</Text>
      <Text variant="data">{value ?? "-"}</Text>
    </View>
  );
}
