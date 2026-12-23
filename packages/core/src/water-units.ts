// How water is written and spoken everywhere a member sees it: a glass, a toast, the day's total and its target. One
// rule, so the toast, the Fuel card, the water sheet, + Log and onboarding always agree. Pure.
//
// - Millilitres under 1 litre ("250 ml"), litres from 1 litre with up to two decimals ("1.25 L", "3 L"). Never rounded
//   to a tenth of a litre, so a 250 ml glass is never "0.3 L" anywhere.
// - Whole fluid ounces when the member's Units setting is fl oz ("8 fl oz").
// - Numbers through formatNumber, in the language's own way.
import { formatNumber, t } from "./i18n.ts";
import { mlToFlOz, type LiquidUnit } from "./units.ts";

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

/** The day so far against its target: "250 ml of 3 L". */
export function formatWaterProgress(totalMl: number, targetMl: number, unit: LiquidUnit = "ml"): string {
  return t("common:units.waterOf", { total: formatWater(totalMl, unit), target: formatWater(targetMl, unit) });
}

/** The same, spoken: "250 millilitres of 3 litres". */
export function spokenWaterProgress(totalMl: number, targetMl: number, unit: LiquidUnit = "ml"): string {
  return t("common:units.waterOf", { total: spokenWater(totalMl, unit), target: spokenWater(targetMl, unit) });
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
