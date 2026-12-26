// Units and formats. Everything is stored and calculated in metric (kg, km, cm, ml, kcal); these turn a metric value
// into what the member chose to see, and what they type back into metric. Pure.
import { formatNumber, t, locale } from "./i18n.ts";

export type WeightUnit = "kg" | "lb";
export type DistanceUnit = "km" | "mi";
export type HeightUnit = "cm" | "ft-in";
export type LiquidUnit = "ml" | "fl-oz";
export type EnergyUnit = "kcal" | "kj";
export type WeekStart = "monday" | "sunday";
export type Units = {
  weight: WeightUnit;
  distance: DistanceUnit;
  height: HeightUnit;
  liquid: LiquidUnit;
  energy: EnergyUnit;
  weekStart: WeekStart;
  /** The day (YYYY-MM-DD) the week start last changed, so a switch mid-week counts the boundary Sunday once. */
  weekStartSince?: string;
};

export const METRIC: Units = { weight: "kg", distance: "km", height: "cm", liquid: "ml", energy: "kcal", weekStart: "monday" };

/** Exact factors: the pound and the inch are defined in metric. US fluid ounces, the ones food labels use. */
export const KG_PER_LB = 0.45359237;
export const KM_PER_MI = 1.609344;
export const CM_PER_IN = 2.54;
export const ML_PER_FL_OZ = 29.5735295625;
export const KJ_PER_KCAL = 4.184;

const round = (n: number, dp: number) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};
const num = (n: number, dp: number) => round(n, dp).toLocaleString(locale(), { maximumFractionDigits: dp });

// Countries that use pounds, miles, feet and fluid ounces day to day.
const US_STYLE = new Set(["US", "LR", "MM", "PR", "GU", "VI", "AS", "MP", "UM"]);
// The UK: kilos and kilometres, with feet and inches for height.
const UK_STYLE = new Set(["GB", "IM", "JE", "GG"]);
// Weeks start on Sunday here (CLDR first day of week).
const SUNDAY_WEEK = new Set(["US", "CA", "MX", "BR", "JP", "KR", "IL", "PH", "TW", "HK", "IN", "ZA", "AU", "SA", "PR", "GU", "VI", "AS", "MP", "UM", "PE", "CO", "VE", "GT", "HN", "SV", "NI", "PA", "DO", "PY", "BO", "KE", "ET", "ZW", "TH", "ID", "PK", "BD", "NP", "MO", "KH", "LA", "MM", "YE", "LR", "JM", "BS", "BZ", "TT", "BT", "BW", "MZ", "MT", "WS", "AG", "DM"]);

/** Defaults from the phone's region (an ISO country code such as GB or US). Metric when it is unknown. */
export function unitsForRegion(region: string | null | undefined): Units {
  const r = (region ?? "").toUpperCase();
  const weekStart: WeekStart = SUNDAY_WEEK.has(r) ? "sunday" : "monday";
  if (US_STYLE.has(r)) return { weight: "lb", distance: "mi", height: "ft-in", liquid: "fl-oz", energy: "kcal", weekStart };
  if (UK_STYLE.has(r)) return { weight: "kg", distance: "km", height: "ft-in", liquid: "ml", energy: "kcal", weekStart };
  if (r === "AU" || r === "NZ") return { ...METRIC, energy: "kj", weekStart };
  return { ...METRIC, weekStart };
}

const pick = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);
/** Reads saved units back, keeping the fallback for anything missing or malformed. */
export function readUnits(raw: unknown, fallback: Units = METRIC): Units {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    weight: pick(r["weight"], ["kg", "lb"], fallback.weight),
    distance: pick(r["distance"], ["km", "mi"], fallback.distance),
    height: pick(r["height"], ["cm", "ft-in"], fallback.height),
    liquid: pick(r["liquid"], ["ml", "fl-oz"], fallback.liquid),
    energy: pick(r["energy"], ["kcal", "kj"], fallback.energy),
    weekStart: pick(r["weekStart"], ["monday", "sunday"], fallback.weekStart),
    ...(typeof r["weekStartSince"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r["weekStartSince"]) ? { weekStartSince: r["weekStartSince"] } : {}),
  };
}

// Weight. Lifts are entered to 0.5 in either unit; body weight to 0.1.
export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const lbToKg = (lb: number) => lb * KG_PER_LB;
/** The number shown for a weight, in the member's unit. */
export const weightValue = (kg: number, unit: WeightUnit, dp = 1) => round(unit === "lb" ? kgToLb(kg) : kg, dp);
/** Decimal places for a lift's weight: pounds to 0.1, kilos to 0.01 (so a 1.25 kg plate still shows). */
export const liftDecimals = (unit: WeightUnit) => (unit === "lb" ? 1 : 2);
/**
 * A lift's weight as the member sees it, everywhere: set rows, the logger's weight field, cards and recaps. 55 kg in
 * pounds is 121.25 exactly, and shows as 121.3 wherever it appears. Display only: the stored kg never changes.
 */
export const liftWeightValue = (kg: number, unit: WeightUnit) => weightValue(kg, unit, liftDecimals(unit));
/**
 * A lifted weight written for reading, at the lift rounding, through the app's number formatting: “1,102.3” lb,
 * “132.5” kg. The set row (setText) and the logger's note (keptText) both write it this way, so they match.
 */
export const liftFigure = (kg: number, unit: WeightUnit) => formatNumber(liftWeightValue(kg, unit), { maximumFractionDigits: liftDecimals(unit) });
/** What the member typed, in kg. Lifts typed in pounds keep enough precision to show the same pounds again. */
export const weightToKg = (value: number, unit: WeightUnit) => (unit === "lb" ? round(lbToKg(value), 4) : value);
export const formatWeight = (kg: number, unit: WeightUnit, dp = 1) => `${num(unit === "lb" ? kgToLb(kg) : kg, dp)} ${unit}`;
/** Total weight moved, for summaries: whole numbers. */
export const formatTonnage = (kg: number, unit: WeightUnit) => formatWeight(kg, unit, 0);
/** A kg figure in the member's unit, not rounded. Kilos come back untouched. */
export const inWeightUnit = (kg: number, unit: WeightUnit) => (unit === "lb" ? kgToLb(kg) : kg);
/**
 * A number that is already rounded, with the member's weight unit, from the language file ("82.5 kg", "181.9 lb"). The
 * one place a sentence gets its weight unit: sentences take the whole figure as a {{weight}} slot.
 */
export const weightWithUnit = (value: number | string, unit: WeightUnit) => t(unit === "lb" ? "common:units.lb" : "common:units.kg", { num: value });
/** An estimated one-rep max as shown: whole kilos or whole pounds. */
export const e1rmValue = (kg: number, unit: WeightUnit) => Math.round(inWeightUnit(kg, unit));
/** A round example lift for placeholders: 60 kg, or 135 lb (a 45 lb bar and a 45 lb plate each side). */
export const exampleLift = (unit: WeightUnit) => weightWithUnit(unit === "lb" ? 135 : 60, unit);
/** "102 kg", "225 lb". */
export const formatE1rm = (kg: number, unit: WeightUnit) => weightWithUnit(formatNumber(e1rmValue(kg, unit)), unit);
/**
 * The weights a field accepts, as the member reads them. Kilos as they are; pounds rounded inwards, so every figure
 * shown is accepted (30 kg is 66.1 lb: 66 would be refused, so it reads 67). The check itself stays in kg.
 */
export function weightRangeInUnit(loKg: number, hiKg: number, unit: WeightUnit): [number, number] {
  return unit === "lb" ? [Math.ceil(kgToLb(loKg) - 1e-9), Math.floor(kgToLb(hiKg) + 1e-9)] : [loKg, hiKg];
}
/** The same range as words: "30 kg" and "300 kg", or "67 lb" and "661 lb". */
export function formatWeightRange(loKg: number, hiKg: number, unit: WeightUnit): [string, string] {
  const [lo, hi] = weightRangeInUnit(loKg, hiKg, unit);
  return [weightWithUnit(num(lo, 1), unit), weightWithUnit(num(hi, 1), unit)];
}

// Distance.
export const kmToMi = (km: number) => km / KM_PER_MI;
export const miToKm = (mi: number) => mi * KM_PER_MI;
export const distanceValue = (km: number, unit: DistanceUnit, dp = 2) => round(unit === "mi" ? kmToMi(km) : km, dp);
export const distanceToKm = (value: number, unit: DistanceUnit) => (unit === "mi" ? round(miToKm(value), 4) : value);
export const formatDistance = (km: number, unit: DistanceUnit, dp = 2) => `${num(unit === "mi" ? kmToMi(km) : km, dp)} ${unit}`;
/** Seconds per km or per mile, as m:ss with the unit. */
export function formatPace(secPerKm: number | null, unit: DistanceUnit): string {
  if (secPerKm === null || !Number.isFinite(secPerKm) || secPerKm <= 0) return "-";
  const s = Math.round(unit === "mi" ? secPerKm * KM_PER_MI : secPerKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} /${unit}`;
}
/** Speed for rides: km/h or mph. */
export const formatSpeed = (kmh: number, unit: DistanceUnit) => (unit === "mi" ? t("common:units.mph", { num: num(kmToMi(kmh), 1) }) : t("common:units.kmH", { num: num(kmh, 1) }));

// Height.
export function cmToFtIn(cm: number): { ft: number; in: number } {
  let inches = Math.round(cm / CM_PER_IN);
  const ft = Math.floor(inches / 12);
  inches -= ft * 12;
  return { ft, in: inches };
}
export const ftInToCm = (ft: number, inches: number) => round((ft * 12 + inches) * CM_PER_IN, 1);
export function formatHeight(cm: number, unit: HeightUnit): string {
  if (unit === "cm") return t("common:units.cm", { cm: Math.round(cm) });
  const h = cmToFtIn(cm);
  return t("common:units.ftIn", { ft: h.ft, in: h.in });
}

// Liquids. Water and drinks are logged in 50 ml steps or whole fluid ounces.
export const mlToFlOz = (ml: number) => ml / ML_PER_FL_OZ;
export const flOzToMl = (oz: number) => oz * ML_PER_FL_OZ;
export const liquidValue = (ml: number, unit: LiquidUnit) => (unit === "fl-oz" ? round(mlToFlOz(ml), 0) : Math.round(ml));
export const liquidToMl = (value: number, unit: LiquidUnit) => (unit === "fl-oz" ? Math.round(flOzToMl(value)) : Math.round(value));
export function formatLiquid(ml: number, unit: LiquidUnit): string {
  if (unit === "fl-oz") return t("common:units.flOz", { num: num(mlToFlOz(ml), 0) });
  return ml >= 1000 ? `${num(ml / 1000, 1)} L` : t("common:units.ml", { ml: Math.round(ml) });
}
/** One logged amount of water (a glass, a toast): exact ml for ml, as formatLiquid for fl oz. Never litres, so 1000 ml stays "1000 ml". */
export const formatWaterAmount = (ml: number, unit: LiquidUnit) => (unit === "fl-oz" ? formatLiquid(ml, unit) : t("common:units.ml", { ml: Math.round(ml) }));

// Energy.
export const kcalToKj = (kcal: number) => kcal * KJ_PER_KCAL;
export const kjToKcal = (kj: number) => kj / KJ_PER_KCAL;
export const energyValue = (kcal: number, unit: EnergyUnit) => Math.round(unit === "kj" ? kcalToKj(kcal) : kcal);
/**
 * The figure Fuel's calorie ring shows, in the member's unit: what is left, or once the target is reached, what was
 * eaten. Converted before rounding, so kJ is never a rounded kcal figure times 4.184. Fuel and Today both read it.
 */
export function energyLeft(eatenKcal: number, targetKcal: number, unit: EnergyUnit): { reached: boolean; value: number } {
  const reached = targetKcal > 0 && eatenKcal >= targetKcal;
  return { reached, value: energyValue(reached ? eatenKcal : targetKcal - eatenKcal, unit) };
}
export const energyToKcal =(value: number, unit: EnergyUnit) => (unit === "kj" ? round(kjToKcal(value), 1) : value);
export const formatEnergy = (kcal: number, unit: EnergyUnit) => `${energyValue(kcal, unit).toLocaleString(locale())} ${unit === "kj" ? "kJ" : "kcal"}`;
export const energyLabel = (unit: EnergyUnit) => (unit === "kj" ? "kJ" : "kcal");

// Weeks.
/** 0 for Monday to 6 for Sunday, counted from the member's first day of the week. */
export function weekdayIndex(jsDay: number, start: WeekStart): number {
  return start === "sunday" ? jsDay : (jsDay + 6) % 7;
}
/** The first day of the week containing a YYYY-MM-DD date, as YYYY-MM-DD. */
export function weekStartOf(day: string, start: WeekStart): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - weekdayIndex(d.getUTCDay(), start));
  return d.toISOString().slice(0, 10);
}
/** Weekday initials in the member's order. */
export const weekdayLetters = (start: WeekStart) => (start === "sunday" ? ["S", "M", "T", "W", "T", "F", "S"] : ["M", "T", "W", "T", "F", "S", "S"]);

// Plate maths. Plates per side for a target, with the bar in the same unit.
export const PLATES: Record<WeightUnit, number[]> = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };
export const DEFAULT_BAR: Record<WeightUnit, number> = { kg: 20, lb: 45 };
/** Plates for each side, largest first, and what is left over when the target can’t be made exactly. */
export function platesPerSide(target: number, bar: number, unit: WeightUnit): { plates: number[]; leftover: number } {
  let side = round((target - bar) / 2, 3);
  const plates: number[] = [];
  if (side <= 0) return { plates, leftover: round(Math.max(0, target - bar), 3) };
  for (const p of PLATES[unit]) {
    while (side >= p - 1e-9) {
      plates.push(p);
      side = round(side - p, 3);
    }
  }
  return { plates, leftover: round(side * 2, 3) };
}

/** A barbell weight lighter than the empty bar: no plates, and not "just the bar" either. */
export function belowTheBar(target: number, bar: number): boolean {
  return round(target - bar, 3) < 0;
}

/**
 * What the plates leave short, as the member reads it beside the weight field: pounds at the lift rounding (0.1), and
 * nothing under that, so 3.53 lb reads "3.5" and 0.04 lb is not mentioned. Kilos read exactly as before.
 */
export function plateLeftoverText(leftover: number, unit: WeightUnit): string | null {
  const shown = unit === "lb" ? round(leftover, liftDecimals(unit)) : leftover;
  return shown > 0 ? num(shown, unit === "lb" ? liftDecimals(unit) : 3) : null;
}
