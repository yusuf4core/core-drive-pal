import { fmtInt } from "@4core/core/simple";
import type { ReactNode } from "react";
import { View } from "react-native";
import { HexRing } from "@/components/HexRing";
import { useFormat } from "@/lib/units";
import { energyValue } from "@4core/core/units";
import { radius, space, Text, useColours } from "@/ui";

/** Calories left (or over) inside a hexagon, as the 4 Cores rings. It fills as food is logged. */
export function CalorieRing({
  eaten,
  target,
  size = 156,
}: {
  eaten: number;
  target: number;
  size?: number;
}) {
  const c = useColours();
  const remaining = target - eaten;
  const over = remaining < 0;
  const pct = Math.min(1, target > 0 ? eaten / target : 0);
  const fmt = useFormat();
  return (
    <HexRing
      colour={over ? c.danger : c.accentText}
      value={pct * 100}
      size={size}
      stroke={6}
      label={fmt.hidden ? `Today’s fuel, ${Math.round(pct * 100)}% of your target` : `${fmtInt(energyValue(Math.abs(remaining), fmt.units.energy))} ${fmt.energyUnit} ${over ? "over" : "left"} of ${fmtInt(energyValue(target, fmt.units.energy))}`}
      lines={
        fmt.hidden
          ? [{ text: "Today", variant: "subheading", tone: "muted" }]
          : [
              // Counts to the figure. The longest, such as 12,000 kJ, shrinks with its label to stay inside the ring.
              { text: "", variant: "display", count: { value: energyValue(Math.abs(remaining), fmt.units.energy), format: "grouped" }, maxScale: 1.2 },
              { text: `${fmt.energyUnit} ${over ? "over" : "left"}`, variant: "caption", tone: "muted" },
            ]
      }
    />
  );
}

export function Bar({
  pct,
  colour,
  height = 10,
}: {
  pct: number;
  colour?: string;
  height?: number;
}) {
  const c = useColours();
  return (
    <View
      style={{ height, borderRadius: radius.pill, backgroundColor: c.track, overflow: "hidden" }}
    >
      <View
        style={{
          height: "100%",
          width: `${Math.max(0, Math.min(100, pct))}%`,
          backgroundColor: colour ?? c.accentText,
          borderRadius: radius.pill,
        }}
      />
    </View>
  );
}

export function MacroBar({
  label,
  value,
  target,
  colour,
  icon,
}: {
  label: string;
  value: number;
  target: number;
  colour?: string;
  icon?: ReactNode;
}) {
  const hidden = useFormat().hidden;
  return (
    <View
      style={{ gap: space.sm }}
      accessible
      accessibilityLabel={hidden ? `${label}, ${Math.round(target > 0 ? (value / target) * 100 : 0)}% of your target` : `${label} ${Math.round(value)} of ${target} grams`}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: space.sm,
          flexWrap: "wrap",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
          {icon}
          <Text variant="label">{label}</Text>
        </View>
        {hidden ? null : (
          <Text variant="data" style={{ fontSize: 14 }}>
            {fmtInt(Math.round(value))} g / {fmtInt(target)} g
          </Text>
        )}
      </View>
      <Bar pct={target > 0 ? (value / target) * 100 : 0} {...(colour ? { colour } : {})} />
    </View>
  );
}
