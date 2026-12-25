// Progress photos: front, side and back poses, grouped by day, compared with bodyweight and key lifts underneath,
// and a monthly reminder. Copy talks about consistency and numbers, never appearance.
import { t, translatedLabels } from "./i18n.ts";
import { bestLifts, type MapSet } from "./muscle-map.ts";
import { showsOneRepMax } from "./exercise-library.ts";
import type { Sex } from "./goals.ts";
import type { StandardLift } from "./strength-standards.ts";
import { e1rmValue, inWeightUnit, weightWithUnit, type WeightUnit } from "./units.ts";

export const POSES = ["front", "side", "back"] as const;
export type Pose = (typeof POSES)[number];
export const POSE_LABELS: Record<Pose, string> = translatedLabels(POSES, "train:progressPhotos.poses");
/** How to line the photo up with the outline. About position only. */
export const POSE_HINTS: Record<Pose, string> = {
  get front() { return t("train:progressPhotos.faceTheCameraFeetHip"); },
  get side() { return t("train:progressPhotos.turnToYourRightArms"); },
  get back() { return t("train:progressPhotos.faceAwayFeetHipWidth"); },
};

export type ProgressPhoto = { id: string; takenOn: string; pose: Pose; storagePath: string | null; localOnly: boolean; bodyweightKg: number | null };

/** Photos taken on one day, one per pose (the latest of each). */
export type PhotoDay = { date: string; poses: Partial<Record<Pose, ProgressPhoto>>; bodyweightKg: number | null };

/** Photo days, newest first. */
export function photoDays(photos: readonly ProgressPhoto[]): PhotoDay[] {
  const byDate = new Map<string, PhotoDay>();
  for (const p of photos) {
    const day = byDate.get(p.takenOn) ?? { date: p.takenOn, poses: {}, bodyweightKg: null };
    day.poses[p.pose] = p;
    day.bodyweightKg ??= p.bodyweightKg;
    byDate.set(p.takenOn, day);
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** The pair to compare first: the oldest and newest days. Null with fewer than two days. */
export function defaultComparison(days: readonly PhotoDay[]): { before: string; after: string } | null {
  if (days.length < 2) return null;
  return { before: days[days.length - 1]!.date, after: days[0]!.date };
}

/** The pose both days have, front first. */
export function sharedPose(a: PhotoDay, b: PhotoDay, wanted: Pose = "front"): Pose | null {
  if (a.poses[wanted] && b.poses[wanted]) return wanted;
  return POSES.find((p) => a.poses[p] && b.poses[p]) ?? null;
}

/** The storage path for a photo: the member's own folder, which storage policies check. */
export function photoPath(userId: string, photoId: string): string {
  return `${userId}/${photoId}.jpg`;
}

const COMPARE_LIFTS: StandardLift[] = ["squat", "bench", "deadlift"];

export type CompareRow = { label: string; before: string; after: string; change: string; line: string };

/** Bodyweight as shown: to 0.1 in either unit. */
const tenth = (unit: WeightUnit) => (n: number) => Math.round(inWeightUnit(n, unit) * 10) / 10;

/**
 * The words for one row, in the member's weight unit, from the figure as shown (`shown`: bodyweight to 0.1, an
 * estimated max in whole kilos or pounds, as the muscle and Advanced lines show it). In pounds the change is the
 * difference of the two figures shown, so it always adds up. Kilos read exactly as before. Display only: the rows come
 * from the stored kg.
 */
function compareWords(unit: WeightUnit, shown: (kg: number) => number) {
  const kg = (n: number) => weightWithUnit(shown(n), unit);
  /** One line for a row: both values, or the one there is and which side has none. */
  const line = (before: number | null, after: number | null): string => {
    if (before !== null && after !== null) return t("train:progressPhotos.to", { kg: kg(before), kg2: kg(after) });
    if (after !== null) return t("train:progressPhotos.noEarlierEntry", { kg: kg(after) });
    return before !== null ? t("train:progressPhotos.noLaterEntry", { kg: kg(before) }) : t("train:progressPhotos.notLogged");
  };
  const change = (a: number | null, b: number | null) => {
    if (a === null || b === null) return "";
    const d = Math.round((unit === "kg" ? b - a : shown(b) - shown(a)) * 10) / 10;
    return d === 0 ? t("train:progressPhotos.noChange") : t("train:progressPhotos.signedWeight", { sign: d > 0 ? "+" : "−", weight: weightWithUnit(Math.abs(d), unit) });
  };
  return { kg, line, change };
}

/** Numbers under a comparison: bodyweight, then estimated 1RM for squat, bench and deadlift as of each date. */
export function compareRows(before: PhotoDay, after: PhotoDay, sets: MapSet[], who: { sex: Sex; age: number; bodyweightKg: number }, unit: WeightUnit = "kg"): CompareRow[] {
  const { kg, line: compareLine, change } = compareWords(unit, tenth(unit));
  const lifts = compareWords(unit, (n) => e1rmValue(n, unit));
  const rows: CompareRow[] = [];
  if (before.bodyweightKg !== null || after.bodyweightKg !== null) {
    rows.push({
      label: t("train:progressPhotos.bodyweight"),
      before: before.bodyweightKg === null ? t("train:progressPhotos.notLogged") : kg(before.bodyweightKg),
      after: after.bodyweightKg === null ? t("train:progressPhotos.notLogged") : kg(after.bodyweightKg),
      change: change(before.bodyweightKg, after.bodyweightKg),
      line: compareLine(before.bodyweightKg, after.bodyweightKg),
    });
  }
  // Under 18s get no max lifts: bodyweight only.
  if (!showsOneRepMax(who.age)) return rows;
  const at = (d: PhotoDay) => bestLifts({ ...who, bodyweightKg: d.bodyweightKg ?? who.bodyweightKg, today: d.date, sets });
  const a = at(before);
  const b = at(after);
  for (const lift of COMPARE_LIFTS) {
    const x = a.get(lift);
    const y = b.get(lift);
    if (!x && !y) continue;
    rows.push({ label: t("train:progressPhotos.est1rm", { label: (x ?? y)!.label }), before: x ? lifts.kg(x.e1rmKg) : t("train:progressPhotos.notLogged"), after: y ? lifts.kg(y.e1rmKg) : t("train:progressPhotos.notLogged"), change: lifts.change(x?.e1rmKg ?? null, y?.e1rmKg ?? null), line: lifts.line(x?.e1rmKg ?? null, y?.e1rmKg ?? null) });
  }
  return rows;
}

/** One calendar month after a date, on the same day or the month's last day. */
export function addMonth(date: string): string {
  const [y = 2000, m = 1, d = 1] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const out = new Date(Date.UTC(y, m, Math.min(d, last)));
  return out.toISOString().slice(0, 10);
}

/** The next reminder: a month after the last photo day, or a month from today before the first. Never in the past. */
export function nextReminderDate(lastPhotoDay: string | null, today: string): string {
  let next = addMonth(lastPhotoDay ?? today);
  while (next <= today) next = addMonth(next);
  return next;
}

export const REMINDER_TITLE = () => t("notifications:progressPhotos.title");
export const REMINDER_BODY = () => t("notifications:progressPhotos.body");

/** A line about consistency for the photos screen. Never about how someone looks. */
export function photoStreakText(days: readonly PhotoDay[]): string {
  if (days.length === 0) return t("train:progressPhotos.takeYourFirstSetFront");
  if (days.length === 1) return t("train:progressPhotos.n1SetSoFarNext");
  return t("train:progressPhotos.setsOver", { days: days.length, monthsBetween: monthsBetween(days[days.length - 1]!.date, days[0]!.date) });
}

function monthsBetween(a: string, b: string): string {
  const [ya = 0, ma = 0] = a.split("-").map(Number);
  const [yb = 0, mb = 0] = b.split("-").map(Number);
  const n = Math.max(1, (yb - ya) * 12 + (mb - ma));
  return t("train:progressPhotos.month", { count: n });
}
