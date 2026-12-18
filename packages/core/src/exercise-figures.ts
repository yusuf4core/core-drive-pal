// Exercise figures: flat-figure stills of an exercise's start and end (and sometimes middle) positions, rendered from
// the 3D rig in docs/exercise-animation-illustrated. Which exercises have them, in what order the detail screen shows
// them, and how long each pose and crossfade lasts. The images themselves are app assets.

export type FigurePosition = "start" | "middle" | "end";
export type FigureBody = "male" | "female";
export type FigureScheme = "light" | "dark";

/** Library exercise id -> the clip its stills come from, and the positions it has. */
const SE: readonly FigurePosition[] = ["start", "end"];

// The first 20 exercises, by how often the plan engine uses them (starter plans first), whose stills pass every
// check. The rest fall back to the muscle map until they are delivered (see the proposal in the pull request).
export const EXERCISE_FIGURES: Readonly<Record<string, { clip: string; positions: readonly FigurePosition[] }>> = {
  "lateral-raise": { clip: "lateral-raise", positions: SE },
  "db-bicep-curl": { clip: "dumbbell-curl", positions: SE },
  "db-rdl": { clip: "dumbbell-rdl", positions: SE },
  "rdl": { clip: "romanian-deadlift", positions: SE },
  "hip-thrust": { clip: "hip-thrust", positions: SE },
  "calf-raise": { clip: "calf-raise", positions: SE },
  "overhead-cable-ext": { clip: "overhead-cable-ext", positions: SE },
  "hip-abduction": { clip: "hip-abduction", positions: SE },
  "glute-bridge": { clip: "glute-bridge", positions: SE },
  "dead-bug": { clip: "dead-bug", positions: SE },
  "single-arm-db-row": { clip: "single-arm-db-row", positions: SE },
  "goblet-squat": { clip: "goblet-squat", positions: SE },
  "single-leg-db-calf-raise": { clip: "single-leg-db-calf-raise", positions: SE },
  "bodyweight-squat": { clip: "bodyweight-squat", positions: SE },
  "db-overhead-tricep": { clip: "db-overhead-tricep", positions: SE },
  "diamond-push-up": { clip: "diamond-push-up", positions: SE },
  "hamstring-walkout": { clip: "hamstring-walkout", positions: SE },
  "single-leg-bridge": { clip: "single-leg-bridge", positions: SE },
  "chest-supported-row": { clip: "chest-supported-row", positions: SE },
  "lying-leg-curl": { clip: "lying-leg-curl", positions: SE },
};

/** Crossfade timing: each pose holds, then fades into the next. */
export const FIGURE_HOLD_MS = 1400;
export const FIGURE_FADE_MS = 600;

/** The stills an exercise has, in the order they are shown, or null if it has none yet. */
export function figureFor(exerciseId: string): { clip: string; positions: readonly FigurePosition[] } | null {
  return EXERCISE_FIGURES[exerciseId] ?? null;
}

/** The order the crossfade walks through: start, any middle, end, and back (start to end, then end to start). */
export function figureLoop(positions: readonly FigurePosition[]): FigurePosition[] {
  const order = (["start", "middle", "end"] as const).filter((p) => positions.includes(p));
  if (order.length < 3) return order;
  return [...order, "middle"];
}

/** The asset key for one still: clip, body, position and light or dark. */
export function figureKey(clip: string, body: FigureBody, position: FigurePosition, scheme: FigureScheme): string {
  return `${clip}-${body}-${position}-${scheme}`;
}
