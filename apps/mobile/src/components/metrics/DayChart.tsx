// The last 30 days of one metric: a dot for each day with a reading, joined only between days next to each other, so a
// gap stays a gap. A dashed line marks the member’s own 30-day average. Tap a day, or with VoiceOver swipe up or
// down, to read its value. The chosen day is larger and ringed, and its value is written under the chart, so colour is
// never the only cue.
import { chartSummary, pointLabel, type MetricStats } from "@4core/core/metrics";
import type { EnergyUnit } from "@4core/core/units";
import { useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { t } from "@/lib/i18n";
import { space, Text, useColours } from "@/ui";

type Props = { stats: MetricStats; energy: EnergyUnit; height?: number };

export function DayChart({ stats, energy, height = 180 }: Props) {
  const c = useColours();
  const [width, setWidth] = useState(0);
  const days = stats.days;
  const lastWithValue = days.reduce((at, d, i) => (d.value !== null ? i : at), days.length - 1);
  const [chosen, setChosen] = useState(lastWithValue);
  const values = days.flatMap((d) => (d.value === null ? [] : [d.value]));
  if (!values.length) return null;

  const lo = Math.min(...values, stats.avg30 ?? Infinity);
  const hi = Math.max(...values, stats.avg30 ?? -Infinity);
  const pad = Math.max((hi - lo) * 0.15, hi * 0.02, 1);
  // Amounts (sleep, steps, energy) start from zero, so a short night never looks like none. Heart figures zoom in.
  const fromZero = stats.metric === "sleep" || stats.metric === "steps" || stats.metric === "activeKcal";
  const yMin = fromZero ? 0 : Math.max(0, lo - pad);
  const yMax = hi + pad;
  const inset = 12;
  const step = days.length > 1 ? Math.max(0, width - inset * 2) / (days.length - 1) : 0;
  const x = (i: number) => inset + i * step;
  const y = (v: number) => inset + (1 - (v - yMin) / (yMax - yMin)) * (height - inset * 2);
  const move = (by: number) => setChosen((i) => Math.min(days.length - 1, Math.max(0, i + by)));
  const pick = (px: number) => setChosen(Math.min(days.length - 1, Math.max(0, Math.round((px - inset) / Math.max(step, 1)))));
  const current = days[chosen]!;

  return (
    <View style={{ gap: space.sm }}>
      <Pressable
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={(e) => pick(e.nativeEvent.locationX)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={chartSummary(stats, energy)}
        accessibilityValue={{ text: pointLabel(current, stats.metric, energy) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => move(e.nativeEvent.actionName === "increment" ? 1 : -1)}
        style={{ height }}
      >
        {width > 0 ? (
          <Svg width={width} height={height}>
            <Line x1={0} x2={width} y1={height - 1} y2={height - 1} stroke={c.border} strokeWidth={1} />
            {stats.avg30 !== null ? <Line x1={inset} x2={width - inset} y1={y(stats.avg30)} y2={y(stats.avg30)} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="5 5" /> : null}
            {days.map((d, i) => {
              const next = days[i + 1];
              return d.value !== null && next?.value != null ? <Line key={`l${d.date}`} x1={x(i)} y1={y(d.value)} x2={x(i + 1)} y2={y(next.value)} stroke={c.accentText} strokeWidth={2.5} strokeLinecap="round" /> : null;
            })}
            {days.map((d, i) => (d.value === null ? null : <Circle key={d.date} cx={x(i)} cy={y(d.value)} r={i === chosen ? 6 : 3.5} fill={c.accentText} stroke={i === chosen ? c.surface : undefined} strokeWidth={i === chosen ? 2 : 0} />))}
            {current.value !== null ? <Circle cx={x(chosen)} cy={y(current.value)} r={10} fill="none" stroke={c.accentText} strokeWidth={1.5} /> : <Line x1={x(chosen)} x2={x(chosen)} y1={inset} y2={height - inset} stroke={c.borderStrong} strokeWidth={1} strokeDasharray="2 4" />}
          </Svg>
        ) : null}
      </Pressable>
      <Text variant="bodyStrong" importantForAccessibility="no" accessibilityElementsHidden>{pointLabel(current, stats.metric, energy)}</Text>
      {stats.avg30 !== null ? <Text variant="caption" tone="muted">{t("metrics:chart.average")}</Text> : null}
      <Text variant="caption" tone="muted">{t("metrics:chart.gaps")}</Text>
    </View>
  );
}
