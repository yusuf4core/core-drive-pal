import { describe, expect, it } from "bun:test";
import { EXPORT_FILE_KEEP_MS, exportFilesToDelete, isExportFile } from "../src/export-files.ts";
import { csvFileName } from "../src/csv.ts";
import { exportFileName } from "../src/account.ts";
import { SHARE_CARD_IDS, shareFileName } from "../src/share-cards.ts";

const NOW = Date.parse("2026-12-22T10:00:00Z");
const MIN = 60_000;

describe("export files in the cache", () => {
  it("knows every file the exports write, and nothing else", () => {
    expect(isExportFile(csvFileName("workouts", "2026-12-22"))).toBe(true);
    expect(isExportFile(csvFileName("food", "2026-12-22"))).toBe(true);
    expect(isExportFile(exportFileName("2026-12-22"))).toBe(true);
    // Other files the app saves in the same cache folder: share-card pictures (also "4core-…", see shareFileName),
    // including workouts titled like an export, and the share photo. None of them may ever be deleted as an export.
    for (const title of ["Upper A", "Data", "Workouts 2026-12-22", "Food and water 2026-12-22", ""]) {
      for (const id of SHARE_CARD_IDS) expect(isExportFile(shareFileName(title, id))).toBe(false);
    }
    expect(shareFileName("Data", SHARE_CARD_IDS[0])).toMatch(/^4core-/);
    for (const other of ["share-photo-source.jpg", "share-card-123.png", "4core-data.json", "notes.csv", "4core-workouts-2026-12-22.csv.tmp", "x4core-data-2026-12-22.json", "ImagePicker", ""]) expect(isExportFile(other)).toBe(false);
  });

  it("keeps a new file at app start, so an app it was shared to can finish reading it (Android)", () => {
    expect(EXPORT_FILE_KEEP_MS).toBe(10 * MIN);
    const files = [
      { name: "4core-workouts-2026-12-22.csv", modifiedMs: NOW - 2 * MIN },
      { name: "4core-food-and-water-2026-12-21.csv", modifiedMs: NOW - 2 * 24 * 60 * MIN },
      { name: "4core-data-2026-12-01.json", modifiedMs: NOW - 10 * MIN },
      { name: "4core-data-2026-12-22.json", modifiedMs: NOW - 10 * MIN + 1 },
      { name: "share-card.png", modifiedMs: NOW - 99 * MIN },
      // A share-card picture is also "4core-…": however old, it is never an export.
      { name: shareFileName("Upper A", SHARE_CARD_IDS[0]), modifiedMs: NOW - 99 * MIN },
    ];
    expect(shareFileName("Upper A", SHARE_CARD_IDS[0])).toMatch(/^4core-.*\.png$/);
    expect(exportFilesToDelete(files, NOW, false)).toEqual(["4core-food-and-water-2026-12-21.csv", "4core-data-2026-12-01.json"]);
  });

  it("deletes every export file on sign-out and account deletion, however new", () => {
    const files = [
      { name: "4core-workouts-2026-12-22.csv", modifiedMs: NOW },
      { name: "4core-data-2026-12-22.json", modifiedMs: NOW - MIN },
      { name: "avatar.jpg", modifiedMs: NOW - 99 * MIN },
      ...SHARE_CARD_IDS.map((id) => ({ name: shareFileName("Workouts 2026-12-22", id), modifiedMs: NOW - 99 * MIN })),
    ];
    expect(exportFilesToDelete(files, NOW, true)).toEqual(["4core-workouts-2026-12-22.csv", "4core-data-2026-12-22.json"]);
  });

  it("never keeps a file for good: an unknown time, or one far ahead of the clock, counts as old", () => {
    const files = [
      { name: "4core-workouts-2026-12-20.csv", modifiedMs: null },
      { name: "4core-data-2026-12-20.json", modifiedMs: NOW + 11 * MIN },
      { name: "4core-food-and-water-2026-12-22.csv", modifiedMs: NOW + MIN },
    ];
    expect(exportFilesToDelete(files, NOW, false)).toEqual(["4core-workouts-2026-12-20.csv", "4core-data-2026-12-20.json"]);
  });
});
