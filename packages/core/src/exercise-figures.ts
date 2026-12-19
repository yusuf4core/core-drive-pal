// Exercise figures: flat-figure stills of an exercise's start and end (and sometimes middle) positions, rendered from
// the 3D rig in docs/exercise-animation-illustrated. Which exercises have them, in what order the detail screen shows
// them, and how long each pose and crossfade lasts. The images themselves are app assets.
import { FIGURE_DATA, type FigureArrow } from "./exercise-figures-data.ts";

export type FigurePosition = "start" | "middle" | "end";
export type FigureBody = "male" | "female";
export type FigureScheme = "light" | "dark";

export type { FigureArrow };

/** Library exercise id -> the clip its stills come from, the positions it has, and any direction arrow. Every
 * exercise whose stills pass every check and their independent review; the rest fall back to the muscle map. */
export const EXERCISE_FIGURES = FIGURE_DATA;

/** Crossfade timing: each pose holds, then fades into the next. */
export const FIGURE_HOLD_MS = 1400;
export const FIGURE_FADE_MS = 600;

/** The stills an exercise has, in the order they are shown, or null if it has none yet. */
export function figureFor(exerciseId: string): { clip: string; positions: readonly FigurePosition[] } | null {
  return EXERCISE_FIGURES[exerciseId] ?? null;
}

/** The order the crossfade walks through: start, any middle, then end, and round to the start again. A three-position
 * exercise (a thruster: dumbbells at the shoulders, the squat, the press overhead) runs in that order, as the
 * movement does. */
export function figureLoop(positions: readonly FigurePosition[]): FigurePosition[] {
  return (["start", "middle", "end"] as const).filter((p) => positions.includes(p));
}

/** The direction arrow drawn over an exercise's end still for one body (a small movement), or null. */
export function figureArrow(exerciseId: string, body: FigureBody): FigureArrow | null {
  return EXERCISE_FIGURES[exerciseId]?.arrows?.[body] ?? null;
}

/** The asset key for one still: clip, body, position and light or dark. */
export function figureKey(clip: string, body: FigureBody, position: FigurePosition, scheme: FigureScheme): string {
  return `${clip}-${body}-${position}-${scheme}`;
}
