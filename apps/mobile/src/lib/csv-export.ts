// The spreadsheet export: reads the member's own logs through packages/api, has core turn them into CSV text, writes
// the file to this phone's cache and opens the share sheet. Nothing is uploaded and no analytics are sent.
import { exportFoodLogs, exportLoneCardio, exportWater, exportWorkouts } from "@4core/api";
import { csvFileName, exportDates, foodCsv, workoutsCsv, type CsvResult, type ExportKind, type ExportRange } from "@4core/core/csv";
import { localDateKey } from "@4core/core/data";
import type { Units } from "@4core/core/units";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { t } from "@/lib/i18n";
import { db } from "./supabase";

export type ExportStage = "reading" | "making";

/**
 * Builds the CSV and hands it to the share sheet. Returns what went in, so the screen can say so, or null when
 * `cancelled()` turned true first (the screen closed): then nothing opens over whatever the member is on now.
 */
export async function shareCsv(kind: ExportKind, range: ExportRange, units: Units, onStage: (stage: ExportStage) => void, cancelled: () => boolean): Promise<CsvResult | null> {
  const today = localDateKey();
  const { from, to } = exportDates(range, today);
  onStage("reading");
  let result: CsvResult;
  if (kind === "workouts") {
    const [workouts, lone] = await Promise.all([exportWorkouts(db, from, to), exportLoneCardio(db, from, to)]);
    if (cancelled()) return null;
    onStage("making");
    result = workoutsCsv(workouts, units, lone);
  } else {
    const [foods, water] = await Promise.all([exportFoodLogs(db, from, to), exportWater(db, from, to)]);
    if (cancelled()) return null;
    onStage("making");
    result = foodCsv(foods, water, units);
  }
  if (result.rows === 0) return result;
  const file = new File(Paths.cache, csvFileName(kind, today));
  if (file.exists) file.delete();
  file.create();
  await file.write(result.text);
  if (cancelled()) return null;
  await Sharing.shareAsync(file.uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text", dialogTitle: t("export:screen.shareTitle") });
  return result;
}
