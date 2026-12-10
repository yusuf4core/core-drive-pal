import { fmtInt } from "@4core/core/simple";
import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { radius, space, Text, useColours } from "@/ui";

/** Calories left (or over) inside a ring, as the web Fuel tab. */
export function CalorieRing({ eaten, target, size = 156 }: { eaten: number; target: number; size?: number }) {
  const c = useColours();
  const remaining = target - eaten;
  const over = remaining < 0;
  const pct = Math.min(1, target > 0 ? eaten / target : 0);
  const stroke = 10;
  const r = size / 2 - stroke - 4;
  const mid = size / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <View accessible accessibilityLabel={`${fmtInt(Math.abs(Math.round(remaining)))} ${over ? "kcal over" : "kcal left"} of ${fmtInt(target)}`} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={mid} cy={mid} r={r} fill="none" stroke={c.track} strokeWidth={stroke} />
        <Circle cx={mid} cy={mid} r={r} fill="none" stroke={over ? c.danger : c.accentText} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - pct)} />
      </Svg>
      <Text variant="display" style={{ color: over ? c.danger : c.text, maxWidth: size - 56 }} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit>{fmtInt(Math.abs(Math.round(remaining)))}</Text>
      {/* The ring is a fixed size, so its label stays inside it at any text size; the full figure is in the accessibility label. */}
      <Text variant="caption" tone="muted" maxFontSizeMultiplier={1.3}>{over ? "kcal over" : "kcal left"}</Text>
    </View>
  );
}

export function Bar({ pct, colour, height = 10 }: { pct: number; colour?: string; height?: number }) {
  const c = useColours();
  return (
    <View style={{ height, borderRadius: radius.pill, backgroundColor: c.track, overflow: "hidden" }}>
      <View style={{ height: "100%", width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: colour ?? c.accentText, borderRadius: radius.pill }} />
    </View>
  );
}

export function MacroBar({ label, value, target, colour, icon }: { label: string; value: number; target: number; colour?: string; icon?: ReactNode }) {
  return (
    <View style={{ gap: space.sm }} accessible accessibilityLabel={`${label} ${Math.round(value)} of ${target} grams`}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space.sm, flexWrap: "wrap" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
          {icon}
          <Text variant="label">{label}</Text>
        </View>
        <Text variant="data" style={{ fontSize: 14 }}>{fmtInt(Math.round(value))} g / {fmtInt(target)} g</Text>
      </View>
      <Bar pct={target > 0 ? (value / target) * 100 : 0} {...(colour ? { colour } : {})} />
    </View>
  );
}
