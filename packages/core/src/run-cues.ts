// Spoken splits on GPS runs, walks, hikes and rides: one short sentence each time the distance passes a whole
// kilometre, or a mile when the member uses miles (the session's own unit). Pure: the app speaks the words
// (apps/mobile/src/lib/run-cues.ts) and keeps the on or off switch on the phone.
import { t } from "./i18n.ts";
import type { GpsKind, GpsRun, GpsSplit } from "./gps-run.ts";

/** On until the member turns them off. */
export const RUN_CUES_DEFAULT = true;

/** Open-water swims have no cues: nobody hears them in the water. */
export function cuesForKind(kind: GpsKind): boolean {
  return kind !== "swim-open";
}

/** Splits that `after` has and `before` did not: the ones to speak now. Several at once after a gap in fixes. */
export function newSplits(before: Pick<GpsRun, "splits"> | null, after: Pick<GpsRun, "splits">): GpsSplit[] {
  const seen = before?.splits.length ?? 0;
  return after.splits.slice(seen);
}

/** “5 minutes 12 seconds”, “1 hour 2 minutes”, “45 seconds”. Words, not digits with colons, so it reads aloud well. */
export function spokenDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts: string[] = [];
  if (h) parts.push(t("train:runCues.hours", { count: h }));
  if (m) parts.push(t("train:runCues.minutes", { count: m }));
  // Seconds are dropped past an hour: nobody needs them read out by then.
  if (s && !h) parts.push(t("train:runCues.seconds", { count: s }));
  return parts.length ? parts.join(" ") : t("train:runCues.seconds", { count: 0 });
}

/**
 * What is said for one split: “Kilometre 3. Split 5 minutes 12 seconds. Total 15 minutes 40 seconds.”
 * `totalSec` is the moving time when the split ended.
 */
export function splitCue(split: Pick<GpsSplit, "n" | "timeSec">, unit: GpsRun["unit"], totalSec: number): string {
  return t(unit === "mi" ? "train:runCues.mile" : "train:runCues.kilometre", {
    n: split.n,
    split: spokenDuration(split.timeSec),
    total: spokenDuration(totalSec),
  });
}

/** Every sentence to say after a change from `before` to `after`, oldest first. Empty when cues are off. */
export function cuesToSpeak(before: GpsRun | null, after: GpsRun, on: boolean): string[] {
  if (!on || !cuesForKind(after.kind)) return [];
  const fresh = newSplits(before, after);
  let total = after.splits.slice(0, after.splits.length - fresh.length).reduce((n, s) => n + s.timeSec, 0);
  return fresh.map((s) => {
    total += s.timeSec;
    return splitCue(s, after.unit, total);
  });
}
