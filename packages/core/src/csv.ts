// A member's own workouts, food and water as CSV text, for Excel, Numbers or Google Sheets. Pure.
//
// RFC 4180: fields with a comma, quote or line break are quoted, quotes are doubled, lines end in CRLF. The text
// starts with a UTF-8 byte order mark so Excel reads accents and typographic quotes correctly. Dates are YYYY-MM-DD so
// a column sorts. Food and workout names are typed by the member, so a text cell that a spreadsheet would run as a
// formula (=, +, -, @, tab or carriage return first) gets a leading apostrophe. Numbers are written as numbers and
// never escaped, so a negative number stays a number.
//
// Strava: workouts imported from Strava are left out (the cautious reading of Strava's API Agreement, which keeps
// Strava data to its owner inside the app). Google Health and Health Connect imports are the member's own data and
// are included, with their source in its own column.
import { activityById } from "./activities.ts";
import { entryPortion } from "./fuel.ts";
import { hasKey, t } from "./i18n.ts";
import { MEALS, type LogEntry } from "./log.ts";
import type { WorkoutEntry } from "./programmes.ts";
import { wallClock } from "./time-zones.ts";
import { distanceValue, energyLabel, energyValue, liquidValue, weightValue, type Units } from "./units.ts";

export type CsvCell = string | number | null | undefined;

/** Read by Excel as "this file is UTF-8". */
export const CSV_BOM = "﻿";
const CRLF = "\r\n";

/** First characters a spreadsheet may treat as the start of a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/** One cell. Numbers as plain digits (no grouping, "." for decimals); text made safe, then quoted when it needs it. */
export function csvCell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** The whole file: byte order mark, then one CRLF-ended line per row. */
export function csvText(rows: ReadonlyArray<ReadonlyArray<CsvCell>>): string {
  return CSV_BOM + rows.map((r) => r.map(csvCell).join(",") + CRLF).join("");
}

export type ExportKind = "workouts" | "food";
export type ExportRange = "all" | "year" | "30d";
export const EXPORT_KINDS: readonly ExportKind[] = ["workouts", "food"];
export const EXPORT_RANGES: readonly ExportRange[] = ["all", "year", "30d"];

/** The first day logged data could have. "All time" starts here. */
export const EARLIEST_DAY = "2000-01-01";

/** The days a range covers, both ends included, for the member's today (YYYY-MM-DD). */
export function exportDates(range: ExportRange, today: string): { from: string; to: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error(`Not a date: ${today}`);
  if (range === "year") return { from: `${today.slice(0, 4)}-01-01`, to: today };
  if (range === "30d") return { from: new Date(Date.parse(`${today}T12:00:00Z`) - 29 * 86_400_000).toISOString().slice(0, 10), to: today };
  return { from: EARLIEST_DAY, to: today };
}

export function csvFileName(kind: ExportKind, today: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error(`Not a date: ${today}`);
  return kind === "workouts" ? `4core-workouts-${today}.csv` : `4core-food-and-water-${today}.csv`;
}

/** The one check for Strava, whatever the case or spacing the source column holds. */
export const isStrava = (source: string | null | undefined): boolean => typeof source === "string" && source.trim().toLowerCase() === "strava";

/** Where a workout came from, as the Source column says it. */
export function workoutSource(w: Pick<WorkoutEntry, "cardio">): string {
  const source = w.cardio?.source;
  if (source === "Google Health") return t("train:activitySources.googleHealth");
  if (source === "Health Connect") return t("train:activitySources.healthConnect");
  if (!source || source === "GPS" || source === "Manual") return t("export:values.app");
  // Any other import is named as it was stored: it is data, not copy.
  return source;
}

/** What kind of workout: an activity's own name, Strength without cardio, Cardio otherwise. */
export function workoutType(w: Pick<WorkoutEntry, "cardio">): string {
  if (!w.cardio) return t("export:values.strength");
  const id = w.cardio.activity;
  if (id) {
    const known = activityById(id);
    if (known) return known.label;
    if (hasKey(`train:gpsRun.${id}`)) return t(`train:gpsRun.${id}`);
  }
  return t("export:values.cardio");
}

/** Seconds as h:mm:ss, which spreadsheets read as a length of time. */
export function clockDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;

export function workoutHeadings(units: Pick<Units, "weight" | "distance">): string[] {
  return [
    t("export:csv.date"),
    t("export:csv.workout"),
    t("export:csv.type"),
    t("export:csv.source"),
    t("export:csv.minutes"),
    t("export:csv.exercise"),
    t("export:csv.set"),
    t("export:csv.setType"),
    t("export:csv.reps"),
    t("export:csv.weight", { unit: units.weight }),
    t("export:csv.distance", { unit: units.distance }),
    t("export:csv.time"),
  ];
}

export type CsvResult = { text: string; rows: number; leftOut: number };

/**
 * Workouts, oldest first: one line per ticked set, one line for the cardio part (distance and time), and one line
 * for a workout with neither. Strava imports are left out and counted.
 */
export function workoutsCsv(workouts: ReadonlyArray<WorkoutEntry>, units: Pick<Units, "weight" | "distance">): CsvResult {
  const kept = workouts.filter((w) => !isStrava(w.cardio?.source));
  const ordered = [...kept].sort((a, b) => a.date.localeCompare(b.date) || (a.startedAt ?? 0) - (b.startedAt ?? 0) || a.id.localeCompare(b.id));
  const rows: CsvCell[][] = [];
  for (const w of ordered) {
    const head: CsvCell[] = [w.date, w.title, workoutType(w), workoutSource(w), Math.round(w.durationMin)];
    const before = rows.length;
    if (w.cardio) {
      rows.push([...head, null, null, null, null, null, distanceValue(w.cardio.distanceKm, units.distance, 2) || null, clockDuration(w.cardio.durationSec)]);
    }
    for (const ex of w.exercises) {
      let n = 0;
      for (const s of ex.sets) {
        if (!s.done) continue;
        n++;
        const type = s.setType === "warmup" ? t("export:values.warmup") : t("export:values.working");
        rows.push([...head, ex.name, n, type, s.reps, weightValue(s.weightKg, units.weight, 2), null, null]);
      }
    }
    if (rows.length === before) rows.push(head);
  }
  return { text: csvText([workoutHeadings(units), ...rows]), rows: rows.length, leftOut: workouts.length - kept.length };
}

export type WaterRow = { date: string; ml: number; loggedAt?: number | null };

export function foodHeadings(units: Pick<Units, "energy" | "liquid">): string[] {
  return [
    t("export:csv.date"),
    t("export:csv.time"),
    t("export:csv.meal"),
    t("export:csv.food"),
    t("export:csv.brand"),
    t("export:csv.amount"),
    t("export:csv.energy", { unit: energyLabel(units.energy) }),
    t("export:csv.protein"),
    t("export:csv.carbs"),
    t("export:csv.fat"),
    t("export:csv.water", { unit: units.liquid === "fl-oz" ? t("export:values.flOz") : t("export:values.ml") }),
  ];
}

/**
 * Food and water, oldest first. Each food is a line with its meal, portion and nutrients; each glass of water is a
 * line with only the water column filled. Water times are on the wall clock in `zone`, or this device's when none.
 */
export function foodCsv(foods: ReadonlyArray<LogEntry>, water: ReadonlyArray<WaterRow>, units: Pick<Units, "energy" | "liquid">, zone?: string): CsvResult {
  const mealName = (id: string) => MEALS.find((m) => m.id === id)?.label ?? id;
  const clock = (ms: number | null | undefined) => {
    if (ms === null || ms === undefined || !Number.isFinite(ms)) return "";
    const w = wallClock(ms, zone);
    return `${String(w.hour).padStart(2, "0")}:${String(w.minute).padStart(2, "0")}`;
  };
  const lines: Array<{ date: string; time: string; cells: CsvCell[] }> = [
    ...foods.map((f) => ({
      date: f.date,
      time: f.time.slice(0, 5),
      cells: [f.date, f.time.slice(0, 5), mealName(f.meal), f.name, f.brand ?? null, entryPortion(f), energyValue(f.nutrients.kcal, units.energy), round(f.nutrients.protein, 1), round(f.nutrients.carbs, 1), round(f.nutrients.fat, 1), null] as CsvCell[],
    })),
    ...water.map((w) => {
      const time = clock(w.loggedAt);
      return { date: w.date, time, cells: [w.date, time || null, t("export:values.water"), null, null, null, null, null, null, null, liquidValue(w.ml, units.liquid)] as CsvCell[] };
    }),
  ];
  lines.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  return { text: csvText([foodHeadings(units), ...lines.map((l) => l.cells)]), rows: lines.length, leftOut: 0 };
}
