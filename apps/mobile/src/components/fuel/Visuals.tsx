import { t } from "@/lib/i18n";
import { energyOverNote, energyParts } from "@4core/core/cores";
import { fmtInt } from "@4core/core/simple";
import type { ReactNode } from "react";
import { View } from "react-native";
import { HexRing } from "@/components/HexRing";
import { LabelRowLine } from "@/components/LabelRows";
import { useFormat } from "@/lib/units";
import { energyValue } from "@4core/core/units";
import { radius, space, Text, useColours } from "@/ui";

/**
 * Calories left inside a hexagon, as the 4 Cores rings. It fills as food is logged and stays closed past the target,
 * where it shows what was eaten instead. Going well over is a plain note under the card (EnergyOverNote), never red.
 */
export function CalorieRing({
  eaten,
  target,
  size = 156,
  pastDay,
}: {
  eaten: number;
  target: number;
  size?: number;
  /** An earlier day (Fuel past day): always says what was eaten, never what is left, and names the day for Hide numbers. */
  pastDay?: string;
}) {
  const c = useColours();
  const reached = (target > 0 && eaten >= target) || pastDay !== undefined;
  const pct = Math.min(1, target > 0 ? eaten / target : 0);
  const fmt = useFormat();
  const shown = energyValue(reached ? eaten : target - eaten, fmt.units.energy);
  return (
    <HexRing
      colour={c.core.energy}
      value={pct * 100}
      size={size}
      stroke={6}
      label={fmt.hidden ? (pastDay ? t("screens:fuel.visuals.ofYourTarget", { label: pastDay, value: Math.round(pct * 100) }) : t("screens:fuel.visuals.todaySFuelOfYour", { value: Math.round(pct * 100) })) : t(reached ? "screens:fuel.visuals.eatenOf" : "screens:fuel.visuals.leftOf", { shown: fmtInt(shown), energyUnit: fmt.energyUnit, energyValue: fmtInt(energyValue(target, fmt.units.energy)) })}
      lines={
        fmt.hidden
          ? [{ text: pastDay ?? t("screens:fuel.visuals.today"), variant: "subheading", tone: "muted" }]
          : [
              // Counts to the figure. The longest, such as 12,000 kJ, shrinks with its label to stay inside the ring.
              { text: "", variant: "display", count: { value: shown, format: "grouped" }, maxScale: 1.2 },
              { text: t(reached ? "screens:fuel.visuals.unitEaten" : "screens:fuel.visuals.unitLeft", { energyUnit: fmt.energyUnit }), variant: "caption", tone: "muted" },
            ]
      }
    />
  );
}

/** “Over by 450 kcal” once calories are more than 10% over target: neutral, and nothing for Hide numbers. */
export function EnergyOverNote({ kcal, kcalTarget }: { kcal: number; kcalTarget: number }) {
  const fmt = useFormat();
  const note = energyOverNote(energyParts({ kcal, kcalTarget, protein: 0, proteinTarget: 0 }).overKcal, fmt.units.energy);
  if (fmt.hidden || !note) return null;
  return <Text variant="caption" tone="muted">{note}</Text>;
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

/** A macro's figure beside its label: “161 g / 168 g”. */
export const macroFigure = (value: number, target: number) => `${fmtInt(Math.round(value))} g / ${fmtInt(target)} g`;

export function MacroBar({
  label,
  value,
  target,
  colour,
  icon,
  stacked = false,
}: {
  label: string;
  value: number;
  target: number;
  colour?: string;
  icon?: ReactNode;
  /** Set by the group (useLabelRows): the figure on a line of its own, as in every other row. */
  stacked?: boolean;
}) {
  const hidden = useFormat().hidden;
  return (
    <View
      style={{ gap: space.sm }}
      accessible
      accessibilityLabel={hidden ? t("screens:fuel.visuals.ofYourTarget", { label, value: Math.round(target > 0 ? (value / target) * 100 : 0) }) : t("screens:fuel.visuals.ofGrams", { label, value: Math.round(value), target })}
    >
      <LabelRowLine stacked={stacked}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
          {icon}
          <Text variant="label">{label}</Text>
        </View>
        {hidden ? null : (
          <Text variant="data" style={{ fontSize: 14 }}>
            {macroFigure(value, target)}
          </Text>
        )}
      </LabelRowLine>
      <Bar pct={target > 0 ? (value / target) * 100 : 0} {...(colour ? { colour } : {})} />
    </View>
  );
}
