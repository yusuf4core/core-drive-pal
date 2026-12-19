// Written by docs/exercise-animation-illustrated/tools/app_export.py from the stills that pass every check
// and their independent review. Do not edit by hand.

export type FigureArrow = { x: number; tip: number; tail: number; width: number; head: number };

/** Library exercise id -> the clip its stills come from, the positions it has, and for a small movement the
 * arrow drawn over the end still for each body (fractions of the picture's width and height). */
export const FIGURE_DATA: Readonly<Record<string, { clip: string; positions: readonly ("start" | "middle" | "end")[]; arrows?: { male?: FigureArrow; female?: FigureArrow } }>> = {
  "lateral-raise": { clip: "lateral-raise", positions: ["start", "end"] },
  "db-bicep-curl": { clip: "dumbbell-curl", positions: ["start", "end"] },
  "db-rdl": { clip: "dumbbell-rdl", positions: ["start", "end"] },
  "hip-thrust": { clip: "hip-thrust", positions: ["start", "end"] },
  "calf-raise": { clip: "calf-raise", positions: ["start", "end"], arrows: {male: {x: 0.4072, tip: 0.623, tail: 0.7324, width: 0.008, head: 0.028}, female: {x: 0.4072, tip: 0.6279, tail: 0.7373, width: 0.008, head: 0.028}} },
  "hip-abduction": { clip: "hip-abduction", positions: ["start", "end"] },
  "dead-bug": { clip: "dead-bug", positions: ["start", "end"] },
  "single-arm-db-row": { clip: "single-arm-db-row", positions: ["start", "end"] },
  "pike-push-up": { clip: "pike-push-up", positions: ["start", "end"] },
  "goblet-squat": { clip: "goblet-squat", positions: ["start", "end"] },
  "bw-reverse-lunge": { clip: "forward-lunge", positions: ["start", "end"] },
  "single-leg-db-calf-raise": { clip: "single-leg-db-calf-raise", positions: ["start", "end"], arrows: {male: {x: 0.2188, tip: 0.624, tail: 0.7334, width: 0.008, head: 0.028}, female: {x: 0.2402, tip: 0.6299, tail: 0.7393, width: 0.008, head: 0.028}} },
  "bodyweight-squat": { clip: "bodyweight-squat", positions: ["start", "end"] },
  "db-overhead-tricep": { clip: "db-overhead-tricep", positions: ["start", "end"] },
  "diamond-push-up": { clip: "diamond-push-up", positions: ["start", "end"] },
  "db-bent-over-row": { clip: "dumbbell-row", positions: ["start", "end"] },
  "rear-delt-fly": { clip: "rear-delt-fly", positions: ["start", "end"] },
  "hamstring-walkout": { clip: "hamstring-walkout", positions: ["start", "end"] },
  "thruster-db": { clip: "thruster-db", positions: ["start", "middle", "end"] },
  "chest-supported-row": { clip: "chest-supported-row", positions: ["start", "end"] },
  "db-pullover": { clip: "db-pullover", positions: ["start", "end"] },
  "reverse-lunge": { clip: "reverse-lunge", positions: ["start", "end"] },
  "sliding-leg-curl": { clip: "sliding-leg-curl", positions: ["start", "end"] },
  "lying-leg-curl": { clip: "lying-leg-curl", positions: ["start", "end"] },
  "pec-deck-fly": { clip: "pec-deck-fly", positions: ["start", "end"] },
  "leg-extension": { clip: "leg-extension", positions: ["start", "end"] },
  "leg-curl": { clip: "leg-curl", positions: ["start", "end"] },
  "db-chest-fly": { clip: "db-chest-fly", positions: ["start", "end"] },
  "hanging-knee-raise": { clip: "hanging-knee-raise", positions: ["start", "end"] },
  "incline-db-curl": { clip: "incline-db-curl", positions: ["start", "end"] },
  "pallof-press": { clip: "pallof-press", positions: ["start", "end"] },
  "cable-seated-row": { clip: "cable-seated-row", positions: ["start", "end"] },
  "skullcrusher": { clip: "lying-triceps-extension", positions: ["start", "end"] },
  "front-plank": { clip: "plank", positions: ["start", "end"] },
  "chin-up": { clip: "chin-up", positions: ["start", "end"] },
  "bb-bicep-curl": { clip: "barbell-curl", positions: ["start", "end"] },
  "hammer-curl": { clip: "hammer-curl", positions: ["start", "end"] },
  "reverse-curl": { clip: "reverse-curl", positions: ["start", "end"] },
  "rope-tricep-pushdown": { clip: "rope-tricep-pushdown", positions: ["start", "end"] },
};
