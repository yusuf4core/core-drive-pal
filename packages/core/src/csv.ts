// A member's own workouts, food and water as CSV text, for Excel, Numbers or Google Sheets. Pure.
//
// RFC 4180: fields with a comma, quote or line break are quoted, quotes are doubled, lines end in CRLF. The text
// starts with a UTF-8 byte order mark so Excel reads accents and typographic quotes correctly. Dates are YYYY-MM-DD so
// a column sorts. Food and workout names are typed by the member, so a text cell that a spreadsheet could run as a
// formula gets a leading apostrophe. Numbers are written as numbers and never escaped, so a negative number stays a
// number.
//
// Strava: workouts imported from Strava are left out (the cautious reading of Strava's API Agreement, which keeps
// Strava data to its owner inside the app). A workout is Strava's when the workout says so (imported_from) or its
// cardio does, so half an import with no cardio row is still left out. Google Health and Health Connect imports are
// the member's own data and are included, with their source in its own column.
import { ACTIVITIES, activityById } from "./activities.ts";
import { IMPORT_KINDS, isStrava, type ConnectionStatus, type Provider } from "./activity-sources.ts";
import { entryPortion } from "./fuel.ts";
import { GPS_KINDS } from "./gps-run.ts";
import { t } from "./i18n.ts";
import { MEALS, type LogEntry } from "./log.ts";
import { OWN_KINDS } from "./own-sessions.ts";
import { wallClock } from "./time-zones.ts";
import { distanceValue, energyLabel, energyValue, liquidValue, weightValue, type Units } from "./units.ts";

export type CsvCell = string | number | null | undefined;

/** Read by Excel as "this file is UTF-8". */
export const CSV_BOM = "﻿";
const CRLF = "\r\n";

/**
 * A spreadsheet may run text as a formula when it starts with =, +, - or @ (or their full-width forms), also after
 * leading spaces, or when it starts with a tab or carriage return.
 */
const FORMULA_START = /^(?:[\t\r]|\s*[=+\-@＝＋－＠])/;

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

/**
 * The line when nothing matched, saying what was empty. Workouts that were all Strava's say so, since the Train tab
 * shows them. Suggests All time only when it is not already chosen, so it never loops.
 */
export function emptyLine(kind: ExportKind, range: ExportRange, leftOut: number): string {
  if (kind === "workouts" && leftOut > 0) return range === "all" ? t("export:screen.onlyStrava") : t("export:screen.onlyStravaDates");
  if (range === "all") return kind === "workouts" ? t("export:screen.nothingYetWorkouts") : t("export:screen.nothingYetFood");
  return kind === "workouts" ? t("export:screen.nothingWorkouts") : t("export:screen.nothingFood");
}

export type ImportNotes = { strava: boolean; googleHealth: boolean; healthConnect: boolean };

/**
 * Which notes about imports apply to this member, one per app they linked (now or before). A provider never linked
 * has no status or not_linked. Health Connect is named only on a phone that can connect it (namesHealthConnect in
 * health-app-names.ts): never on iPhone or with its flag off.
 */
export function importNotes(apps: ReadonlyArray<{ provider: Provider; status: ConnectionStatus | null }>, phone: { healthConnect: boolean } = { healthConnect: false }): ImportNotes {
  const linked = (p: Provider) => apps.some((a) => a.provider === p && a.status !== null && a.status !== "not_linked");
  return { strava: linked("strava"), googleHealth: linked("google_health"), healthConnect: phone.healthConnect && linked("health_connect") };
}

/** The lines for those notes: what is included first, then the Strava one. Only the apps linked are named. */
export function importNoteLines(notes: ImportNotes): string[] {
  const lines: string[] = [];
  if (notes.googleHealth && notes.healthConnect) lines.push(t("export:screen.imports"));
  else if (notes.googleHealth) lines.push(t("export:screen.importsGoogleHealth"));
  else if (notes.healthConnect) lines.push(t("export:screen.importsHealthConnect"));
  if (notes.strava) lines.push(t("export:screen.strava"));
  return lines;
}

/** The cardio part of a workout, as much as the file needs. */
export type ExportCardio = { source: string; distanceKm: number; durationSec: number; activity?: string | undefined };
export type ExportSet = { weightKg: number; reps: number; done: boolean; setType?: "working" | "warmup" | undefined };
export type ExportExercise = { exerciseId: string; name: string; sets: ReadonlyArray<ExportSet> };
/** A logged workout, as much as the file needs. A full WorkoutEntry fits. */
export type ExportWorkout = {
  id: string;
  date: string;
  title: string;
  durationMin: number;
  exercises: ReadonlyArray<ExportExercise>;
  cardio?: ExportCardio | undefined;
  startedAt?: number | undefined;
  /** workouts.imported_from: the service it came from, or null when logged in 4Core. */
  importedFrom?: string | null | undefined;
};
/** An older cardio session saved on its own, with no workout. */
export type ExportLoneCardio = ExportCardio & { id: string; date: string; startedAt?: number | undefined };

/** Strava's, by the workout's own mark or by its cardio. */
export const isStravaWorkout = (w: Pick<ExportWorkout, "importedFrom" | "cardio">): boolean => isStrava(w.importedFrom) || isStrava(w.cardio?.source);

/** Where a workout came from, as the Source column says it. */
export function workoutSource(w: Pick<ExportWorkout, "cardio" | "importedFrom">): string {
  const source = w.importedFrom || w.cardio?.source;
  if (source === "Google Health") return t("train:activitySources.googleHealth");
  if (source === "Health Connect") return t("train:activitySources.healthConnect");
  if (!source || source === "GPS" || source === "Manual") return t("export:values.app");
  // Any other import is named as it was stored: it is data, not copy.
  return source;
}

/** The exercise ids 4Core writes for a session counted only in minutes: imports, GPS, Log activity and Log a session. */
const MINUTES_ONLY: ReadonlySet<string> = new Set([
  ...Object.values(IMPORT_KINDS).map((k) => k.exerciseId),
  ...GPS_KINDS.map((k) => k.exerciseId),
  ...ACTIVITIES.map((a) => a.exerciseId),
  ...OWN_KINDS.map((k) => k.exerciseId),
]);

/**
 * Whether an exercise only stands for the session, so the file leaves its set out. Only minutes-only exercises (the
 * ones imports, GPS, Log activity and Log a session write) can be, and then:
 * - with cardio, always: the cardio line carries the time and distance;
 * - without cardio, only as Log a session writes it (ownSessionEntry): the workout's only exercise, one set of 0 kg
 *   whose reps are the workout's minutes. Workout minutes already shows that number, so nothing is lost. The same
 *   exercises are also ordinary ones in the workout logger and AI logging, whose sets hold what the member typed and
 *   whose workout minutes are clock time or an estimate: any set that differs is kept.
 */
export function isPlaceholderSet(w: Pick<ExportWorkout, "cardio" | "exercises" | "durationMin">, ex: Pick<ExportExercise, "exerciseId" | "sets">): boolean {
  if (!MINUTES_ONLY.has(ex.exerciseId)) return false;
  if (w.cardio) return true;
  const s = ex.sets[0];
  return w.exercises.length === 1 && ex.sets.length === 1 && !!s && s.weightKg === 0 && s.reps === Math.round(w.durationMin);
}

/**
 * What kind of workout: an activity's or GPS session's own name, or Cardio. Without cardio, Strength, or for a
 * session logged only in minutes (a class from Log a session), that session's name.
 */
export function workoutType(w: Pick<ExportWorkout, "cardio"> & Partial<Pick<ExportWorkout, "exercises" | "durationMin">>): string {
  if (!w.cardio) {
    const only = w.exercises?.length === 1 ? w.exercises[0] : undefined;
    const placeholder = only && w.durationMin !== undefined && isPlaceholderSet({ exercises: w.exercises!, durationMin: w.durationMin }, only);
    return placeholder ? only.name : t("export:values.strength");
  }
  const id = w.cardio.activity;
  if (id) {
    const known = activityById(id) ?? GPS_KINDS.find((k) => k.id === id);
    if (known) return known.label;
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
    t("export:csv.cardioTime"),
  ];
}

export type CsvResult = { text: string; rows: number; leftOut: number };

/**
 * Workouts, oldest first: one line per ticked set, one line for the cardio part (distance and time), and one line
 * for a workout with neither. A placeholder set (isPlaceholderSet), which only stands for the session, is not
 * written as a set. Older cardio saved on its own comes in as a workout of its own. Strava's are
 * left out and counted.
 */
export function workoutsCsv(workouts: ReadonlyArray<ExportWorkout>, units: Pick<Units, "weight" | "distance">, loneCardio: ReadonlyArray<ExportLoneCardio> = []): CsvResult {
  const lone: ExportWorkout[] = loneCardio.map((c) => {
    const cardio: ExportCardio = { source: c.source, distanceKm: c.distanceKm, durationSec: c.durationSec, activity: c.activity };
    return { id: c.id, date: c.date, title: workoutType({ cardio }), durationMin: c.durationSec / 60, exercises: [], cardio, startedAt: c.startedAt };
  });
  const all = [...workouts, ...lone];
  const kept = all.filter((w) => !isStravaWorkout(w));
  const ordered = [...kept].sort((a, b) => a.date.localeCompare(b.date) || (a.startedAt ?? 0) - (b.startedAt ?? 0) || a.id.localeCompare(b.id));
  const rows: CsvCell[][] = [];
  for (const w of ordered) {
    const head: CsvCell[] = [w.date, w.title, workoutType(w), workoutSource(w), Math.round(w.durationMin)];
    const before = rows.length;
    if (w.cardio) {
      rows.push([...head, null, null, null, null, null, distanceValue(w.cardio.distanceKm, units.distance, 2) || null, clockDuration(w.cardio.durationSec)]);
    }
    for (const ex of w.exercises) {
      if (isPlaceholderSet(w, ex)) continue;
      let n = 0;
      for (const s of ex.sets) {
        if (!s.done) continue;
        n++;
        const type = s.setType === "warmup" ? t("export:values.warmup") : t("export:values.working");
        rows.push([...head, ex.name, n, type, s.reps, weightValue(s.weightKg, units.weight, 2), null, null]);
      }
    }
    // Padded, so every line has as many cells as the headings.
    if (rows.length === before) rows.push([...head, null, null, null, null, null, null, null]);
  }
  return { text: csvText([workoutHeadings(units), ...rows]), rows: rows.length, leftOut: all.length - kept.length };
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
