// The member's units as small formatters for screens. Values are always stored in metric.
import { t } from "@/lib/i18n";
import { formatLitres } from "@4core/core/cores";
import { energyLabel, formatEnergy, formatLiquid, formatWaterAmount, formatWeight, mlToFlOz } from "@4core/core/units";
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
      /** "500 ml", "2.5 L" or "17 fl oz". */
      liquid: (ml: number) => formatLiquid(ml, u.liquid),
      /** One logged amount of water (a glass chip, a toast): "1000 ml" or "34 fl oz". */
      water: (ml: number) => formatWaterAmount(ml, u.liquid),
      /** Day totals and targets: "2.5 L" or "85 fl oz". */
      liquidTotal: (ml: number) => (u.liquid === "fl-oz" ? t("screens:lib.units.flOz", { mlToFlOz: Math.round(mlToFlOz(ml)) }) : `${formatLitres(ml)} L`),
      weight: (kg: number, dp = 1) => formatWeight(kg, u.weight, dp),
    }),
    [u, hidden],
  );
}
