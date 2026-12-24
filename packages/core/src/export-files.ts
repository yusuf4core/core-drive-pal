// Which export files to delete from the app's cache: the spreadsheet files (csvFileName in csv.ts) and the full-data
// export (exportFileName in account.ts). They hold health data, so none is kept longer than its share needs. Pure:
// the app lists the cache and deletes what this returns (apps/mobile/src/lib/export-files.ts).
//
// On Android the app a file was shared to may still be reading it after the share sheet has closed, so at app start
// and when Export opens, a file made in the last few minutes stays. On sign-out and account deletion every one goes.

/** How long a new export file is left alone at app start, so an app it was shared to can finish reading it. */
export const EXPORT_FILE_KEEP_MS = 10 * 60 * 1000;

const EXPORT_FILE = /^4core-(?:workouts|food-and-water)-\d{4}-\d{2}-\d{2}\.csv$|^4core-data-\d{4}-\d{2}-\d{2}\.json$/;

/** Whether a file name is one of our export files, and nothing else in the cache. */
export const isExportFile = (name: string): boolean => EXPORT_FILE.test(name);

export type CachedFile = {
  name: string;
  /** When the file was last written, in ms, or null when the phone can't say. */
  modifiedMs: number | null;
};

/**
 * The names to delete. `everything` (sign-out, account deletion) takes every export file. Otherwise only those older
 * than EXPORT_FILE_KEEP_MS: a file whose time is unknown counts as old, and one dated more than that ahead of now
 * (the clock was changed) too, so no file can stay for good.
 */
export function exportFilesToDelete(files: ReadonlyArray<CachedFile>, nowMs: number, everything: boolean): string[] {
  return files
    .filter((f) => isExportFile(f.name))
    .filter((f) => everything || f.modifiedMs === null || Math.abs(nowMs - f.modifiedMs) >= EXPORT_FILE_KEEP_MS)
    .map((f) => f.name);
}
