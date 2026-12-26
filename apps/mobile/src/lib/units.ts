// The member's units as small formatters for screens. Values are always stored in metric.
import { energyLabel, formatEnergy, formatWeight } from "@4core/core/units";
import { formatWater, formatWaterProgress, shownWaterSum, shownWaterTotal, spokenWater, spokenWaterProgress, waterPercent } from "@4core/core/water-units";
import { useMemo } from "react";
import { usePrefs } from "./prefs";

export function useFormat() {
  const prefs = usePrefs();
  const u = prefs.units;
  const hidden = prefs.hideNumbers;
  return useMemo(
    () => ({
      units: u,
      /** Hide numbers is on: Fuel shows rings and words only. */
      hidden,
      /** "450 kcal" or "1,883 kJ". */
      energy: (kcal: number) => formatEnergy(kcal, u.energy),
      energyUnit: energyLabel(u.energy),
      // Water, one rule everywhere (water-units.ts in core): "250 ml", "1.25 L", "3 L" or "8 fl oz".
      /** Any amount of water or drink: a button, a can, a glass, a toast. */
      liquid: (ml: number) => formatWater(ml, u.liquid),
      /** One logged amount of water (a glass chip, a toast). The same rule as `liquid`. */
      water: (ml: number) => formatWater(ml, u.liquid),
      /** Day totals and targets. The same rule as `liquid`, so a total and the glass in it agree. */
      liquidTotal: (ml: number) => formatWater(ml, u.liquid),
      /**
       * A day's total shown beside its target: under the target it never reads as the target's own figure
       * (shownWaterTotal in core), so the total and "of 3 L" agree with the Hydration line and the spoken label.
       * `parts` are the amounts listed with it (hydrationPartsMl in core): in fl oz the total is their shown sum.
       */
      waterTotalOf: (totalMl: number, targetMl: number, parts?: readonly number[]) => formatWater(shownWaterTotal(totalMl, targetMl, u.liquid, parts), u.liquid),
      /** A day's total with no target beside it: in fl oz, the shown sum of `parts` (shownWaterSum in core). */
      waterTotal: (totalMl: number, parts?: readonly number[]) => formatWater(shownWaterSum(totalMl, u.liquid, parts), u.liquid),
      /** The same, for screen readers. */
      waterTotalSpoken: (totalMl: number, parts?: readonly number[]) => spokenWater(shownWaterSum(totalMl, u.liquid, parts), u.liquid),
      /** The same, for screen readers. */
      waterTotalOfSpoken: (totalMl: number, targetMl: number, parts?: readonly number[]) => spokenWater(shownWaterTotal(totalMl, targetMl, u.liquid, parts), u.liquid),
      /** The percentage beside waterTotalOf, rounded down from the same figures so the two agree (waterPercent in core). */
      waterPercent: (totalMl: number, targetMl: number, parts?: readonly number[]) => waterPercent(totalMl, targetMl, u.liquid, parts),
      /** "250 ml of 3 L". */
      waterOf: (totalMl: number, targetMl: number, parts?: readonly number[]) => formatWaterProgress(totalMl, targetMl, u.liquid, parts),
      /** For screen readers: "250 millilitres", "8 fluid ounces". */
      waterSpoken: (ml: number) => spokenWater(ml, u.liquid),
      /** For screen readers: "250 millilitres of 3 litres". */
      waterOfSpoken: (totalMl: number, targetMl: number, parts?: readonly number[]) => spokenWaterProgress(totalMl, targetMl, u.liquid, parts),
      weight: (kg: number, dp = 1) => formatWeight(kg, u.weight, dp),
    }),
    [u, hidden],
  );
}
