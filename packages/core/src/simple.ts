import { t, locale } from "./i18n.ts";
import type { ProgrammeDay } from "./programmes.ts";

export function fmtInt(n: number): string {
  const safe = Number.isFinite(n) ? Math.round(n) : 0;
  return safe.toLocaleString(locale());
}

export function fmtGrams(n: number): string {
  return `${fmtInt(n)} g`;
}

export function fmtKcal(n: number, unit: "kcal" | "kj" = "kcal"): string {
  return unit === "kj" ? t("common:simple.kj", { value: fmtInt(n * 4.184) }) : t("common:simple.kcal", { n: fmtInt(n) });
}

const PLAIN_DAY_TITLES: Record<string, string> = {
  get "bul-upper-a"() { return t("common:simple.chestShoulders"); },
  get "bul-lower-a"() { return t("common:simple.legs"); },
  get "bul-upper-b"() { return t("common:simple.backArms"); },
  get "bul-lower-b"() { return t("common:simple.legsGlutes"); },
  get "lfb-a"() { return t("common:simple.fullBody"); },
  get "lfb-b"() { return t("common:simple.fullBody"); },
  get "lfb-c"() { return t("common:simple.fullBody"); },
  get "ph-lower"() { return t("common:simple.legs"); },
  get "ph-run-1"() { return t("common:simple.fastRun8Km"); },
  get "ph-upper"() { return t("common:simple.upperBody"); },
  get "ph-run-2"() { return t("common:simple.easyRun12Km"); },
  get "mm-1"() { return t("common:simple.legsChest"); },
  get "mm-2"() { return t("common:simple.backGlutes"); },
  get "mm-3"() { return t("common:simple.fullBody"); },
};

export function sessionDisplayName(dayId: string, technicalTitle: string, simpleMode: boolean): string {
  if (!simpleMode) return technicalTitle;
  return PLAIN_DAY_TITLES[dayId] ?? technicalTitle.replace(/\s*·\s*(Push|Pull|Squat|Hinge)\s*Focus/i, "").trim();
}

export function loadLabel(load: ProgrammeDay["load"], simpleMode: boolean): string {
  if (simpleMode) {
    if (load === "high") return t("common:simple.hardSession");
    if (load === "moderate") return t("common:simple.mediumSession");
    return t("common:simple.easySession");
  }
  if (load === "high") return t("common:simple.highLoad");
  if (load === "moderate") return t("common:simple.moderateLoad");
  return t("common:simple.lowLoad");
}

export function recoveryStatus(score: number): "good" | "okay" | "low" {
  if (score >= 70) return "good";
  if (score >= 52) return "okay";
  return "low";
}

export function effortLabel(simpleMode: boolean): string {
  return simpleMode ? t("common:simple.effort110") : "RPE";
}

export function bestLiftLabel(simpleMode: boolean): string {
  return simpleMode ? t("common:simple.bestLift") : t("common:simple.estimated1rm");
}