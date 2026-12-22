// The last 30 days of one metric: a dot for each day with a reading, joined only between days next to each other, so a
// gap stays a gap. A dashed line marks the member’s own 30-day average. The top and bottom values sit at the start
// edge and the first date and Today under the chart, so the shape has a scale. Tap a day, or with VoiceOver swipe up
// or down, to read its value. The chosen day is larger and ringed, and its value is written under the chart, so colour
// is never the only cue. Time runs the reading way, so the chart mirrors in a right-to-left language. Today’s steps and
// energy are still counting: the dot is hollow, it is read “so far”, and the chart starts on the last whole day.
import { chartScale, chartStartLabel, chartSummary, defaultChartDay, formatMetric, hasGaps, isPartPoint, pointLabel, showsPartDay, type MetricStats } from "@4core/core/metrics";
import type { EnergyUnit } from "@4core/core/units";
import { useEffect, useState } from "react";
import { I18nManager, Pressable, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { t } from "@/lib/i18n";
import { useScreenReader } from "@/ui/system-settings";
import { mirrored, space, Text, useColours } from "@/ui";

type Props = { stats: MetricStats; energy: EnergyUnit; height?: number };

export function DayChart({ stats, energy, height = 180 }: Props) {
  const c = useColours();
  const reader = useScreenReader();
  const [width, setWidth] = useState(0);
  const days = stats.days;
  const [chosen, setChosen] = useState(() => defaultChartDay(stats));
  // New figures (a refresh, a sync): back to the newest whole day.
  useEffect(() => setChosen(defaultChartDay(stats)), [stats]);
  if (!days.some((d) => d.value !== null)) return null;

  const { min, max } = chartScale(stats);
  const inset = 12;
  const step = days.length > 1 ? Math.max(0, width - inset * 2) / (days.length - 1) : 0;
  const x = (i: number) => inset + i * step;
  const y = (v: number) => inset + (1 - (v - min) / (max - min)) * (height - inset * 2);
  const move = (by: number) => setChosen((i) => Math.min(days.length - 1, Math.max(0, i + by)));
  const pick = (px: number) => {
    const fromStart = I18nManager.isRTL ? width - px : px;
    setChosen(Math.min(days.length - 1, Math.max(0, Math.round((fromStart - inset) / Math.max(step, 1)))));
  };
  const current = days[chosen]!;
  const scale = (v: number) => formatMetric(stats.metric, v, energy);

  return (
    <View style={{ gap: space.sm }}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Text variant="caption" tone="muted">{scale(max)}</Text>
      </View>
      <Pressable
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        // With VoiceOver a double tap lands in the middle: the day is chosen by swiping up or down instead.
        onPress={(e) => !reader && pick(e.nativeEvent.locationX)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={chartSummary(stats, energy)}
        accessibilityValue={{ text: pointLabel(stats, chosen, energy) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => move(e.nativeEvent.actionName === "increment" ? 1 : -1)}
        style={{ height }}
      >
        {width > 0 ? (
          <View style={mirrored()}>
            <Svg width={width} height={height}>
              <Line x1={0} x2={width} y1={height - 1} y2={height - 1} stroke={c.border} strokeWidth={1} />
              {stats.avg30 !== null ? <Line x1={inset} x2={width - inset} y1={y(stats.avg30)} y2={y(stats.avg30)} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="5 5" /> : null}
              {days.map((d, i) => {
                const next = days[i + 1];
                // Today’s steps and energy are part of a day: a dot on its own, not a drop in the line.
                const partToday = isPartPoint(stats, i + 1);
                return d.value !== null && next?.value != null && !partToday ? <Line key={`l${d.date}`} x1={x(i)} y1={y(d.value)} x2={x(i + 1)} y2={y(next.value)} stroke={c.accentText} strokeWidth={2.5} strokeLinecap="round" /> : null;
              })}
              {days.map((d, i) => {
                if (d.value === null) return null;
                // Today’s part day: a hollow dot, so it never reads as a drop.
                if (isPartPoint(stats, i)) return <Circle key={d.date} cx={x(i)} cy={y(d.value)} r={i === chosen ? 6 : 4} fill={c.surface} stroke={c.accentText} strokeWidth={2} />;
                return <Circle key={d.date} cx={x(i)} cy={y(d.value)} r={i === chosen ? 6 : 3.5} fill={c.accentText} stroke={i === chosen ? c.surface : undefined} strokeWidth={i === chosen ? 2 : 0} />;
              })}
              {current.value !== null ? <Circle cx={x(chosen)} cy={y(current.value)} r={10} fill="none" stroke={c.accentText} strokeWidth={1.5} /> : <Line x1={x(chosen)} x2={x(chosen)} y1={inset} y2={height - inset} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="2 4" />}
            </Svg>
          </View>
        ) : null}
      </Pressable>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ gap: space.xxs }}>
        <Text variant="caption" tone="muted">{scale(min)}</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
          <Text variant="caption" tone="muted">{chartStartLabel(stats)}</Text>
          <Text variant="caption" tone="muted">{t("metrics:chart.today")}</Text>
        </View>
      </View>
      <Text variant="bodyStrong" importantForAccessibility="no" accessibilityElementsHidden>{pointLabel(stats, chosen, energy)}</Text>
      {stats.avg30 !== null ? <Text variant="caption" tone="muted">{t("metrics:chart.average")}</Text> : null}
      {showsPartDay(stats) ? <Text variant="caption" tone="muted">{t("metrics:chart.partDay")}</Text> : null}
      {hasGaps(stats) ? <Text variant="caption" tone="muted">{t("metrics:chart.gaps")}</Text> : null}
    </View>
  );
}
