// Deletes export files (the spreadsheet CSVs and the full-data JSON) from this phone's cache. Which ones go is
// packages/core/src/export-files.ts; this only lists the cache and deletes. Called at app start and when Export opens
// (old files only), and on sign-out and account deletion (all of them).
import { exportFilesToDelete, isExportFile } from "@4core/core/export-files";
import { Directory, File, Paths } from "expo-file-system";

/** Deletes one file, quietly: a file that stays is tried again next time, and the cache is the app's own. */
export function removeFile(file: File) {
  try {
    if (file.exists) file.delete();
  } catch {
    // Tried again on the next clear.
  }
}

/** `everything` on sign-out and account deletion; otherwise a file made in the last few minutes is kept. */
export function clearExportFiles(everything: boolean) {
  try {
    // By name first, so only our export files have their time read.
    const files = new Directory(Paths.cache).list().filter((item): item is File => item instanceof File && isExportFile(item.name));
    const names = new Set(exportFilesToDelete(files.map((f) => ({ name: f.name, modifiedMs: f.lastModified ?? null })), Date.now(), everything));
    for (const f of files) if (names.has(f.name)) removeFile(f);
  } catch {
    // Nothing to clear, or the cache can't be listed: nothing to do.
  }
}
