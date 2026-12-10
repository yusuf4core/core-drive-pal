import { fmtInt } from "@4core/core/simple";
import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { radius, space, Text, useColours } from "@/ui";

/** Calories left (or over) inside a ring, as the web Fuel tab. */
export function CalorieRing({ eaten, target }: { eaten: number; target: number }) {
  const c = useColours();
  const remaining = target - eaten;
  const over = remaining < 0;
  const pct = Math.min(1, target > 0 ? eaten / target : 0);
  const r = 64;
  const circumference = 2 * Math.PI * r;
  return (
    <View accessible accessibilityLabel={`${fmtInt(Math.abs(Math.round(remaining)))} ${over ? "kcal over" : "kcal left"} of ${fmtInt(target)}`} style={{ width: 156, height: 156, alignItems: "center", justifyContent: "center" }}>
      <Svg width={156} height={156} viewBox="0 0 156 156" style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={78} cy={78} r={r} fill="none" stroke={c.track} strokeWidth={10} />
        <Circle cx={78} cy={78} r={r} fill="none" stroke={over ? c.danger : c.accentText} strokeWidth={10} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - pct)} />
      </Svg>
      <Text variant="display" style={{ color: over ? c.danger : c.text, maxWidth: 112 }} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit>{fmtInt(Math.abs(Math.round(remaining)))}</Text>
      {/* The ring is a fixed 156 pt, so its label stays inside it at any text size; the full figure is in the accessibility label and the line below. */}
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
        <Text variant="data" style={{ fontSize: 14 }}>{fmtInt(Math.round(value))}g / {fmtInt(target)}g</Text>
      </View>
      <Bar pct={target > 0 ? (value / target) * 100 : 0} {...(colour ? { colour } : {})} />
    </View>
  );
}
