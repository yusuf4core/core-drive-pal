import { t } from "@/lib/i18n";
import { energyParts } from "@4core/core/cores";
import { fmtInt } from "@4core/core/simple";
import { energyValue } from "@4core/core/units";
import { View } from "react-native";
import { Bar, EnergyOverNote } from "@/components/fuel/Visuals";
import { LabelRowLine, useLabelRows } from "@/components/LabelRows";
import { useFormat } from "@/lib/units";
import { space, Text, useColours } from "@/ui";

/** The two parts of the Energy core, as bars in its colour: calories and protein against today’s targets. */
export function EnergyParts({ kcal, kcalTarget, protein, proteinTarget }: { kcal: number; kcalTarget: number; protein: number; proteinTarget: number }) {
  const c = useColours();
  const fmt = useFormat();
  const parts = energyParts({ kcal, kcalTarget, protein, proteinTarget });
  const energy = (n: number) => fmtInt(energyValue(n, fmt.units.energy));
  const rows = [
    { label: t("screens:components.energyParts.calories"), pct: parts.calories.pct, figure: t("screens:components.energyParts.of", { energy: energy(kcal), energy2: energy(kcalTarget), energyUnit: fmt.energyUnit }) },
    { label: t("screens:components.energyParts.protein"), pct: parts.protein.pct, figure: t("screens:components.energyParts.ofG", { protein: fmtInt(Math.round(protein)), proteinTarget: fmtInt(proteinTarget) }) },
  ];
  // Both rows share one layout: if one figure would wrap, both go under their labels.
  const layout = useLabelRows(rows.map((r) => ({ label: r.label, value: fmt.hidden ? null : r.figure })));
  return (
    <View onLayout={layout.onLayout} style={{ gap: space.md }}>
      {rows.map((r) => (
        <View
          key={r.label}
          accessible
          accessibilityLabel={fmt.hidden ? t("screens:components.energyParts.ofYourTarget", { label: r.label, pct: Math.floor(r.pct) }) : `${r.label} ${r.figure}`}
          style={{ gap: space.sm }}
        >
          <LabelRowLine stacked={layout.stacked}>
            <Text variant="label">{r.label}</Text>
            {fmt.hidden ? null : <Text variant="data" style={{ fontSize: 14 }}>{r.figure}</Text>}
          </LabelRowLine>
          <Bar pct={r.pct} colour={c.core.energy} />
        </View>
      ))}
      <EnergyOverNote kcal={kcal} kcalTarget={kcalTarget} />
    </View>
  );
}
