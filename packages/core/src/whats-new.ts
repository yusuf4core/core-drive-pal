import { formatDate, tList } from "./i18n.ts";
// What's new, newest first: shown in Settings > About. Short lines in plain words. Add an entry with each release.
export type Release = { version: string; date: string; lines: string[] };

export const WHATS_NEW: readonly Release[] = [
  {
    version: "1.0.0",
    date: "2026-12-13",
    get lines() {
      return tList("common:whatsNew.v1_0_0");
    },
  },
];

/** "27 December 2026". */
export const releaseDate = (iso: string) => formatDate(new Date(`${iso}T12:00:00Z`), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
