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
    { label: "Calories", pct: parts.calories.pct, figure: `${energy(kcal)} of ${energy(kcalTarget)} ${fmt.energyUnit}` },
    { label: "Protein", pct: parts.protein.pct, figure: `${fmtInt(Math.round(protein))} of ${fmtInt(proteinTarget)} g` },
  ];
  // Both rows share one layout: if one figure would wrap, both go under their labels.
  const layout = useLabelRows(rows.map((r) => ({ label: r.label, value: fmt.hidden ? null : r.figure })));
  return (
    <View onLayout={layout.onLayout} style={{ gap: space.md }}>
      {rows.map((r) => (
        <View
          key={r.label}
          accessible
          accessibilityLabel={fmt.hidden ? `${r.label}, ${Math.round(r.pct)}% of your target` : `${r.label} ${r.figure}`}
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
