// The live GPS screen's big figures: how large they are drawn in the space left for them, and what a screen reader says
// for each. Pure: apps/mobile/src/app/run/index.tsx renders them.
//
// Sizes (audit finding A-025): the live screen must never scroll, and Pause or Finish must never be covered or pushed
// off it. On an iPhone SE with the music panel open, at the largest text size, the full-size figures ran under the
// panel and the buttons. So the figures are fitted to the height their area actually has: full size when there is
// room, smaller in step when there is not. They are already larger than the largest Dynamic Type size, so they never
// grow with text size (the screen sets maxFontSizeMultiplier to 1 on them). At the very smallest, the music panel gives
// way to its slim bar first (musicBarHeld).
//
// Spoken labels: a clock read as digits with colons is read badly (“12:34” as “twelve thirty-four”), so time and pace
// are said in words, “Time: 12 minutes 34 seconds”. They are read when focused, never as a live region.
import { t } from "./i18n.ts";
import { formatGpsDistance, formatGpsPace, type DistanceUnit } from "./gps-run.ts";
import { spokenDuration } from "./run-cues.ts";

/**
 * Point sizes for the time, the distance and the two paces, the gap between their rows, and the labels under them
 * (`label` is the font size, `labelLine` its line height).
 */
export type RunFigureSizes = { time: number; distance: number; pace: number; gap: number; label: number; labelLine: number };

/** The sizes when there is room for them, at the default text size. */
export const RUN_FIGURES_FULL: RunFigureSizes = { time: 96, distance: 80, pace: 44, gap: 48, label: 14, labelLine: 18 };
/** Each figure’s line is this much taller than its size: Saira’s safe line height (apps/mobile/src/ui/line-height.ts). */
export const RUN_FIGURE_LINE = 1.35;
/** The smallest the figures go, as a share of full size: pace is never under 22 points. */
export const RUN_FIGURES_MIN_SCALE = 0.5;
/** Labels grow with the text size up to this many times, as the label text style does elsewhere. */
export const RUN_LABEL_MAX_SCALE = 1.5;
/** A label is never more than this share of the smallest figure, so it never outranks what it names. */
export const RUN_LABEL_OF_FIGURE = 0.6;

/** The height the three rows take at these sizes: each figure on its own line, a label under each. */
export function runFiguresHeight(s: RunFigureSizes): number {
  return Math.ceil(RUN_FIGURE_LINE * s.time) + Math.ceil(RUN_FIGURE_LINE * s.distance) + Math.ceil(RUN_FIGURE_LINE * s.pace) + 2 * s.gap + 3 * s.labelLine;
}

const textScale = (fontScale: number) => (Number.isFinite(fontScale) && fontScale > 0 ? Math.min(fontScale, RUN_LABEL_MAX_SCALE) : 1);

/**
 * The sizes that fit `available` points of height at the phone’s text size (`fontScale`, 1 by default). Full size
 * when they fit; otherwise everything shrinks by the same share, never below RUN_FIGURES_MIN_SCALE. Labels follow the
 * text size, but never above RUN_LABEL_OF_FIGURE of the pace figure. Whole points. With no room, or a room that is
 * not a number, the figures go to their smallest.
 */
export function runFigureSizes(available: number, fontScale = 1): RunFigureSizes {
  const full = RUN_FIGURES_FULL;
  const ts = textScale(fontScale);
  const labelLine = Math.ceil(full.labelLine * ts);
  // Room for the figures once the labels are placed, less 3 points for the three figure lines rounding up.
  const room = available - 3 * labelLine - 3;
  const need = RUN_FIGURE_LINE * (full.time + full.distance + full.pace) + 2 * full.gap;
  const scale = Number.isFinite(room) ? Math.max(RUN_FIGURES_MIN_SCALE, Math.min(1, room / need)) : RUN_FIGURES_MIN_SCALE;
  const time = Math.floor(full.time * scale);
  const distance = Math.floor(full.distance * scale);
  const pace = Math.floor(full.pace * scale);
  const gap = Math.floor(full.gap * scale);
  const label = Math.min(Math.floor(full.label * ts), Math.floor(pace * RUN_LABEL_OF_FIGURE));
  return { time, distance, pace, gap, label, labelLine: Math.ceil((label * full.labelLine) / full.label) };
}

/** Whether the figures fit `available` points, even at their smallest. When they do not, something else must give. */
export function runFiguresFit(available: number, fontScale = 1): boolean {
  return Number.isFinite(available) && runFiguresHeight(runFigureSizes(available, fontScale)) <= available;
}

/**
 * Whether the music panel on the live screen is held to its slim bar, so the figures keep their room. The panel gives
 * way before the figures shrink any further: it is held when the full panel is open and the figures no longer fit at
 * their smallest, and let go once the full panel would fit again. `room` is the height the figures have now, `held` the
 * current answer, `panelHeight` the panel’s height now and `fullHeight` the full panel’s last measured height.
 */
export function musicBarHeld(o: { room: number; fontScale: number; held: boolean; panelFull: boolean; panelHeight: number; fullHeight: number | null }): boolean {
  if (!o.held) return o.panelFull && !runFiguresFit(o.room, o.fontScale);
  if (o.fullHeight === null) return true;
  return !runFiguresFit(o.room - (o.fullHeight - o.panelHeight), o.fontScale);
}

/** “Time: 12 minutes 34 seconds”. */
export function spokenRunTime(sec: number): string {
  return t("screens:run.figures.time", { duration: spokenDuration(sec) });
}

/** “Kilometres: 3.42” or “Miles: 2.13”, the figure as it is shown. */
export function spokenRunDistance(distanceM: number, unit: DistanceUnit): string {
  return t(unit === "mi" ? "screens:run.figures.miles" : "screens:run.figures.kilometres", { value: formatGpsDistance(distanceM, unit) });
}

/**
 * “Pace: 5 minutes 12 seconds per kilometre”, or “Pace: none yet” while there is none (the screen shows “--:--”).
 * `average` gives the average pace instead.
 */
export function spokenRunPace(sec: number, unit: DistanceUnit, average = false): string {
  if (formatGpsPace(sec) === "--:--") return t(average ? "screens:run.figures.averageNone" : "screens:run.figures.paceNone");
  const duration = spokenDuration(sec);
  if (unit === "mi") return t(average ? "screens:run.figures.averageMi" : "screens:run.figures.paceMi", { duration });
  return t(average ? "screens:run.figures.averageKm" : "screens:run.figures.paceKm", { duration });
}
