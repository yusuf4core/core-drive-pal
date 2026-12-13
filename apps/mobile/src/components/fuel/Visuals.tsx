import { fmtInt } from "@4core/core/simple";
import type { ReactNode } from "react";
import { View } from "react-native";
import { HexRing } from "@/components/HexRing";
import { useFormat } from "@/lib/units";
import { energyValue } from "@4core/core/units";
import { CountUp, radius, space, Text, useColours } from "@/ui";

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
    >
      {fmt.hidden ? (
        <Text variant="subheading" tone="muted" maxFontSizeMultiplier={1.3}>Today</Text>
      ) : (
      <>
      {/* Counts to the figure. Five digits or more drop a size so they stay inside the ring. */}
      <CountUp
        value={energyValue(Math.abs(remaining), fmt.units.energy)}
        format="grouped"
        variant="display"
        maxFontSizeMultiplier={1}
        style={{
          color: over ? c.danger : c.text,
          ...(energyValue(Math.abs(remaining), fmt.units.energy) >= 10000 ? { fontSize: 24 } : null),
        }}
      />
      <Text variant="caption" tone="muted" maxFontSizeMultiplier={1.3}>
        {`${fmt.energyUnit} ${over ? "over" : "left"}`}
      </Text>
      </>
      )}
    </HexRing>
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
