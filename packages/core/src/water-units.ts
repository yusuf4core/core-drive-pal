// How water is written and spoken everywhere a member sees it: a glass, a toast, the day's total and its target. One
// rule, so the toast, the Fuel card, the water sheet, + Log and onboarding always agree. Pure.
//
// - Millilitres under 1 litre ("250 ml"), litres from 1 litre with up to two decimals ("1.25 L", "3 L"). Never rounded
//   to a tenth of a litre, so a 250 ml glass is never "0.3 L" anywhere.
// - Whole fluid ounces when the member's Units setting is fl oz ("8 fl oz").
// - Numbers through formatNumber, in the language's own way.
import { formatNumber, t } from "./i18n.ts";
import { flOzToMl, mlToFlOz, type LiquidUnit } from "./units.ts";

/** From here an amount of water is written in litres. */
export const LITRE_FROM_ML = 1000;

const safeMl = (ml: number) => Math.max(0, Number.isFinite(ml) ? ml : 0);
const litres = (ml: number) => Math.round(ml / 10) / 100;

/** An amount in litres as a figure alone, rounded as formatWater rounds it: 2850 is "2.85", 3000 is "3". */
export function litresFigure(ml: number): string {
  return formatNumber(litres(safeMl(ml)), { maximumFractionDigits: 2 });
}

/** "250 ml", "1.25 L", "3 L" or "8 fl oz". */
export function formatWater(ml: number, unit: LiquidUnit = "ml"): string {
  const v = safeMl(ml);
  if (unit === "fl-oz") return t("common:units.flOz", { num: formatNumber(Math.round(mlToFlOz(v))) });
  if (v < LITRE_FROM_ML) return t("common:units.ml", { ml: formatNumber(Math.round(v)) });
  return t("common:units.litres", { num: litresFigure(v) });
}

/** The same amount for a screen reader, in words: "250 millilitres", "1.25 litres", "8 fluid ounces". */
export function spokenWater(ml: number, unit: LiquidUnit = "ml"): string {
  const v = safeMl(ml);
  if (unit === "fl-oz") {
    const n = Math.round(mlToFlOz(v));
    return t("common:units.flOzSpoken", { count: n, num: formatNumber(n) });
  }
  if (v < LITRE_FROM_ML) {
    const n = Math.round(v);
    return t("common:units.mlSpoken", { count: n, num: formatNumber(n) });
  }
  const n = litres(v);
  return t("common:units.litresSpoken", { count: n, num: formatNumber(n, { maximumFractionDigits: 2 }) });
}

/**
 * The day's water in whole fl oz as a member on fl oz sees it listed: each part (a glass, or the line for the 4Core
 * cans) rounded as formatWater rounds it, then added. So the total is always the sum of the amounts shown with it:
 * 70 fl oz and a glass shown as 8 fl oz make 78, never 79 (each part converted on its own, not the millilitres added
 * first and converted once). Display only: what is stored, the Hydration core and XP all use the millilitres.
 */
export function flOzShownSum(partsMl: ReadonlyArray<number>): number {
  return partsMl.reduce((n, ml) => n + Math.round(mlToFlOz(safeMl(ml))), 0);
}

/**
 * The day's total as written, before any target: with `parts` (the amounts listed with it) and fl oz, their shown sum
 * (flOzShownSum), as millilitres formatWater writes as that sum. Otherwise the total itself (millilitres and litres
 * are shown from the real amount, as they always were).
 */
export function shownWaterSum(totalMl: number, unit: LiquidUnit = "ml", parts?: ReadonlyArray<number>): number {
  return unit === "fl-oz" && parts ? flOzToMl(flOzShownSum(parts)) : safeMl(totalMl);
}

/**
 * The total to show against a target. A total under the target that would round up to the target's own figure is
 * rounded down instead: 2,995 ml of 3 L reads "2.99 L of 3 L", not "3 L of 3 L", and 2,928 ml of 2,940 ml in fl oz reads
 * "98 fl oz of 99 fl oz". Every other total is shown as formatWater shows it. Only the words change: what counts as met
 * is the core's own rule, on the real amounts.
 */
export function shownWaterTotal(totalMl: number, targetMl: number, unit: LiquidUnit = "ml", parts?: ReadonlyArray<number>): number {
  const total = safeMl(totalMl);
  const target = safeMl(targetMl);
  if (unit === "fl-oz" && parts) {
    // The sum of the amounts listed (flOzShownSum). Whether the target is met is still decided on the real millilitres:
    // under it the sum never reads as the target's figure, and at or over it never reads below it.
    const oz = flOzShownSum(parts);
    const targetOz = Math.round(mlToFlOz(target));
    return flOzToMl(total >= target ? Math.max(oz, targetOz) : Math.max(0, Math.min(oz, targetOz - 1)));
  }
  if (total >= target) return total;
  // The figures as formatWater writes them, in its steps: whole fl oz, whole ml under a litre, hundredths of a litre.
  if (unit === "fl-oz") {
    const targetOz = Math.round(mlToFlOz(target));
    if (Math.round(mlToFlOz(total)) < targetOz) return total;
    return flOzToMl(Math.max(0, Math.min(Math.floor(mlToFlOz(total)), targetOz - 1)));
  }
  const stepOf = (ml: number) => (ml < LITRE_FROM_ML ? 1 : 10);
  const targetShown = Math.round(target / stepOf(target)) * stepOf(target);
  const step = stepOf(total);
  if (Math.round(total / step) * step < targetShown) return total;
  return Math.max(0, Math.min(Math.floor(total / step) * step, targetShown - step));
}

/**
 * The day's water as a percentage of its target: the one percentage a member sees for water, on Fuel's water card,
 * Today's Hydration tile and the Hydration core screen (LiveCores.hydrationShown). “96% of target” beside
 * “96 fl oz / 100 fl oz”. Worked out from the figures as they are shown (shownWaterTotal with the same `parts`, whole
 * fl oz for a member on fl oz) and rounded down, never to the nearest, so it never shows more than has been done and agrees with the figure
 * beside it. Under the target it never reads 100%; at or over the target it is 100. Display only: the core's progress
 * and when it closes are the core's own rule (buildCores).
 */
export function waterPercent(totalMl: number, targetMl: number, unit: LiquidUnit = "ml", parts?: ReadonlyArray<number>): number {
  const total = safeMl(totalMl);
  const target = safeMl(targetMl);
  if (target <= 0) return 0;
  if (total >= target) return 100;
  const shown = shownWaterTotal(total, target, unit, parts);
  const [part, whole] = unit === "fl-oz" ? [Math.round(mlToFlOz(shown)), Math.round(mlToFlOz(target))] : [shown, target];
  if (whole <= 0) return 0;
  // A hair over a whole number in floating point (96 / 100 * 100 = 96.00000000000001) must not lose a point.
  return Math.max(0, Math.min(99, Math.floor((part / whole) * 100 + 1e-9)));
}

/** The day so far against its target: "250 ml of 3 L". Under the target it never reads as met (shownWaterTotal). */
export function formatWaterProgress(totalMl: number, targetMl: number, unit: LiquidUnit = "ml", parts?: ReadonlyArray<number>): string {
  return t("common:units.waterOf", { total: formatWater(shownWaterTotal(totalMl, targetMl, unit, parts), unit), target: formatWater(targetMl, unit) });
}

/** The same, spoken: "250 millilitres of 3 litres". */
export function spokenWaterProgress(totalMl: number, targetMl: number, unit: LiquidUnit = "ml", parts?: ReadonlyArray<number>): string {
  return t("common:units.waterOf", { total: spokenWater(shownWaterTotal(totalMl, targetMl, unit, parts), unit), target: spokenWater(targetMl, unit) });
}

/** The written unit a field asks for: "ml" or "fl oz". */
export function waterUnitLabel(unit: LiquidUnit): string {
  return unit === "fl-oz" ? t("common:units.flOzWord") : t("common:units.mlWord");
}

/** The unit a field asks for, spoken: "millilitres" or "fluid ounces". */
export function spokenWaterUnit(unit: LiquidUnit): string {
  return unit === "fl-oz" ? t("common:units.flOzSpokenWord") : t("common:units.mlSpokenWord");
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A line already written for the screen (a toast), with each volume amount in it put into words for a screen
 * reader, so VoiceOver says "8 fluid ounces", not "8 f l oz". Only a number followed by a volume unit changes.
 */
export function spokenVolumes(text: string): string {
  const units: Array<{ word: string; key: string }> = [
    { word: t("common:units.flOzWord"), key: "common:units.flOzSpoken" },
    { word: t("common:units.mlWord"), key: "common:units.mlSpoken" },
    { word: t("common:units.litreWord"), key: "common:units.litresSpoken" },
  ];
  let out = text;
  for (const u of units) {
    const re = new RegExp(`(\\d[\\d.,]*)\\s(${escape(u.word)})(?![\\p{L}\\p{N}])`, "gu");
    out = out.replace(re, (_all, num: string) => t(u.key, { count: Number(num.replace(/,/g, "")), num }));
  }
  return out;
}
