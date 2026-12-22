// The live GPS screen's big figures: how large they are drawn in the space left for them, and what a screen reader says
// for each. Pure: apps/mobile/src/app/run/index.tsx renders them.
//
// Sizes (audit finding A-025): the live screen must never scroll, and Pause or Finish must never be covered or pushed
// off it. On an iPhone SE with the music panel open, at the largest text size, the full-size figures ran under the
// panel and the buttons. So the figures are fitted to the height their area actually has: full size when there is
// room, smaller in step when there is not. They are already larger than the largest Dynamic Type size, so they never
// grow with text size (the screen sets maxFontSizeMultiplier to 1 on them).
//
// Spoken labels: a clock read as digits with colons is read badly (“12:34” as “twelve thirty-four”), so time and pace
// are said in words, “Time: 12 minutes 34 seconds”. They are read when focused, never as a live region.
import { t } from "./i18n.ts";
import { formatGpsDistance, formatGpsPace, type DistanceUnit } from "./gps-run.ts";
import { spokenDuration } from "./run-cues.ts";

/** Point sizes for the time, the distance and the two paces, and the gap between their rows. */
export type RunFigureSizes = { time: number; distance: number; pace: number; gap: number };

/** The sizes when there is room for them. */
export const RUN_FIGURES_FULL: RunFigureSizes = { time: 96, distance: 80, pace: 44, gap: 48 };
/** Each figure’s line is this much taller than its size: Saira’s safe line height (apps/mobile/src/ui/line-height.ts). */
export const RUN_FIGURE_LINE = 1.35;
/** The smallest the figures go, as a share of full size. Below it they would no longer be read at a glance. */
export const RUN_FIGURES_MIN_SCALE = 0.25;

/** The height the three rows take at these sizes, with a label of `labelLine` points under each. */
export function runFiguresHeight(s: RunFigureSizes, labelLine: number): number {
  return RUN_FIGURE_LINE * (s.time + s.distance + s.pace) + 2 * s.gap + 3 * labelLine;
}

/**
 * The figure sizes that fit `available` points of height, with labels `labelLine` points tall (they grow with the
 * text size). Full size when they fit; otherwise everything shrinks by the same share, never below
 * RUN_FIGURES_MIN_SCALE. Whole points.
 */
export function runFigureSizes(available: number, labelLine = 18): RunFigureSizes {
  const full = RUN_FIGURES_FULL;
  const room = available - 3 * labelLine;
  const need = runFiguresHeight(full, 0);
  const scale = Math.max(RUN_FIGURES_MIN_SCALE, Math.min(1, Number.isFinite(room) ? room / need : 1));
  if (scale === 1) return full;
  return {
    time: Math.floor(full.time * scale),
    distance: Math.floor(full.distance * scale),
    pace: Math.floor(full.pace * scale),
    gap: Math.floor(full.gap * scale),
  };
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
