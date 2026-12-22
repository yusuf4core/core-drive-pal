// The spreadsheet export: reads the member's own logs through packages/api, has core turn them into CSV text, writes
// the file to this phone's cache and opens the share sheet. Nothing is uploaded and no analytics are sent. The file
// holds health data, so it is kept no longer than the share needs: see lib/export-files.ts.
import { exportFoodLogs, exportLoneCardio, exportWater, exportWorkouts } from "@4core/api";
import { csvFileName, exportDates, foodCsv, workoutsCsv, type CsvResult, type ExportKind, type ExportRange } from "@4core/core/csv";
import { localDateKey } from "@4core/core/data";
import type { Units } from "@4core/core/units";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { t } from "@/lib/i18n";
import { removeFile } from "./export-files";
import { db } from "./supabase";

export type ExportStage = "reading" | "making";

/** The share sheet could not open (sharing not available, or it failed): not a connection problem. */
export class ShareFailedError extends Error {
  constructor() {
    // A code, not copy: the screen shows its own line (export:screen.shareFailed).
    super("share_failed");
    this.name = "ShareFailedError";
  }
}


/**
 * Builds the CSV and hands it to the share sheet. Returns what went in, so the screen can say so, or null when
 * `cancelled()` turned true first (the screen closed): then nothing opens over whatever the member is on now.
 * Throws ShareFailedError when the share sheet itself fails.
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
  if (!(await Sharing.isAvailableAsync())) throw new ShareFailedError();
  const file = new File(Paths.cache, csvFileName(kind, today));
  removeFile(file);
  file.create();
  await file.write(result.text);
  if (cancelled()) {
    removeFile(file);
    return null;
  }
  try {
    await Sharing.shareAsync(file.uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text", dialogTitle: t("export:screen.shareTitle") });
  } catch {
    removeFile(file);
    throw new ShareFailedError();
  } finally {
    // iOS resolves once the sheet has closed and the receiving app has its copy. On Android the app it went to may
    // still be reading it, so there it goes later: once a few minutes old, at app start or when Export opens, or on
    // sign-out (lib/export-files.ts).
    if (Platform.OS === "ios") removeFile(file);
  }
  return result;
}
