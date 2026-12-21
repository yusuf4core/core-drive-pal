import type { TrendPoint } from "@4core/core/body-metrics";
import { dayNumber } from "@4core/core/days";
import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import { space, Text, useColours } from "@/ui";

type Props = {
  points: readonly TrendPoint[];
  /** The value as shown, for the axis labels: units and decimals. */
  format: (v: number) => string;
  accessibilityLabel: string;
  height?: number;
};

/**
 * Readings as dots and the smoothed trend as a line. No goal line and no shaded “healthy” band: the chart shows only
 * the member’s own readings.
 */
export function TrendChart({ points, format, accessibilityLabel, height = 160 }: Props) {
  const c = useColours();
  const [width, setWidth] = useState(0);
  if (points.length === 0) return null;
  const values = points.flatMap((p) => [p.value, p.trend]);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.15, 0.5);
  const yMin = lo - pad;
  const yMax = hi + pad;
  const first = dayNumber(points[0]!.date);
  const last = dayNumber(points[points.length - 1]!.date);
  const span = Math.max(1, last - first);
  const inset = 6;
  const x = (date: string) => inset + ((dayNumber(date) - first) / span) * Math.max(0, width - inset * 2);
  const y = (v: number) => inset + (1 - (v - yMin) / (yMax - yMin)) * (height - inset * 2);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text variant="caption" tone="muted">{format(yMax)}</Text>
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            <Line x1={0} x2={width} y1={height - 1} y2={height - 1} stroke={c.border} strokeWidth={1} />
            {points.map((p) => <Circle key={p.date} cx={points.length === 1 ? width / 2 : x(p.date)} cy={y(p.value)} r={3} fill={c.textMuted} opacity={0.6} />)}
            {points.length > 1 ? <Polyline points={points.map((p) => `${x(p.date)},${y(p.trend)}`).join(" ")} fill="none" stroke={c.accentText} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" /> : null}
          </Svg>
        ) : null}
      </View>
      <Text variant="caption" tone="muted">{format(yMin)}</Text>
    </View>
  );
}
