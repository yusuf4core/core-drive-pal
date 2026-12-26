// Which general cues and mistakes fit which exercise. An exercise without its own cues or mistakes borrows the general
// lines for its kind of movement (cues.json, `defaults`), and some of those describe a different exercise: “Arching the
// lower back off the floor.” on a standing Pallof press, “Bouncing the weight at the bottom.” on a push-up. This file
// WITHHOLDS a general line from an exercise it cannot apply to. It changes no words and never touches an exercise's own
// lines. When in doubt, a line is withheld: fewer general lines is safe, a wrong one is not.
//
// It is data for the owner and a coach to read and correct:
// - GENERAL_LINE_NEEDS: for each general line, the plain condition it needs.
// - The fact lists below: which exercises have each fact. Facts the data already holds (equipment, how it is logged)
//   are read from it; the rest are named here by exercise id. An exercise not named simply lacks that fact.
// Pure. Explicit .ts imports, for Deno.
import { FALLBACK_LANGUAGE, languageResources } from "./i18n.ts";
import { DEFAULT_CUES, DEFAULT_MISTAKES, type Exercise, type MovementPattern } from "./exercises.ts";

// ---------------------------------------------------------------- Facts

/** A fact about an exercise that decides whether a general line fits it. */
export type FitFact =
  // From the data:
  | "weight" //        moves an external weight (barbell, dumbbell, kettlebell, machine, cable, other, or weight added)
  | "reps" //          done for reps (logged as reps, not for time or distance)
  | "minutes" //       a steady effort lasting minutes (logged as cardio or intervals), or named below
  // Named below, by exercise id:
  | "explosive" //     thrown, jumped, slammed or driven fast: no slow lowering
  | "hold" //          a hold: nothing moves
  | "chestPress" //    a press from the chest: bench presses, floor presses, push-ups
  | "chestFly" //      a chest fly
  | "lockout" //       arms straighten at the end of each rep (a press or a dip)
  | "row" //           a row, pulldown or pull-up: the elbows bend and lead
  | "shrug" //         the move is a shrug
  | "squatOnFeet" //   a squat standing on your feet
  | "standingHinge" // a hip hinge from standing: hips go back, then forward to stand tall
  | "splitStance" //   a lunge or split squat: one foot forward, the back knee drops
  | "inPlace" //       done in place, stepping back to the start (not travelling)
  | "slowCore" //      a slow, braced core move or hold
  | "onBack" //        lying on your back on the floor
  | "carryInHands" //  a weight carried in the hands at your sides
  | "walkingCarry" //  walking while carrying a weight
  | "hanging" //       hanging from a bar
  | "lowered" //       on the way back, the working arms lower a weight (or the body) against gravity: not a pulldown,
  //                   pushdown, seated or band row, face pull, pull-apart or a fly that moves sideways or downwards
  | "supported" //     seated, lying, or chest or arms on a pad, so the lower back cannot swing
  | "wornWeight" //    the added weight is worn (a plate on the back, a belt), not held
  | "kneeTracking" //  the knees bend over the feet, as in a squat (squats, thrusters, the leg press)
  | "fromFloor" //     a weight lifted from the floor with a flat back (a power clean, a dumbbell snatch)
  | "sportOrSwim" //   a swim, a sport or a class: pacing and posture lines do not fit
  | "needsKit" //      a bodyweight move that still needs kit: a bar, rings, a bench or box, a wheel, a rope or added weight
  | "frontFoot" //     one foot in front or up on a step takes the weight (lunges, split squats, the step-up)
  | "bracedTrunk" //   the trunk is braced under tension through the whole set (slow core moves, the woodchop)
  | "wristsOnly" //    only the wrists move, forearms resting: nothing above them can swing or shrug
  | "standing"; //     done standing

/** Exercises with each named fact. Ids only; an exercise not listed lacks the fact. */
export const FIT_FACTS: Readonly<Record<Exclude<FitFact, "weight" | "reps">, readonly string[]>> = {
  minutes: ["skipping-rope", "burpee", "burpee-reps", "mountain-climber"],
  explosive: [
    "plyo-push-up", "push-press", "kb-clean-press", "pendlay-row", "kb-swing", "power-clean", "db-snatch", "jump-squat",
    "broad-jump", "box-jump", "box-jump-over", "wall-ball", "thruster-db", "med-ball-slam", "med-ball-rotation",
    "burpee", "burpee-reps", "burpee-broad-jump", "hill-sprints", "mountain-climber",
  ],
  hold: ["front-plank", "side-plank", "hollow-body-hold", "handstand-hold"],
  chestPress: [
    "bench-press", "db-bench-press", "incline-db", "incline-bb-press", "decline-bb-press", "machine-chest-press", "incline-machine-press",
    "push-up", "incline-push-up", "decline-push-up", "weighted-push-up", "diamond-push-up", "plyo-push-up", "floor-press-db",
    "kb-floor-press", "band-chest-press", "close-grip-bench",
  ],
  chestFly: ["cable-chest-fly", "low-to-high-fly", "high-to-low-fly", "pec-deck-fly", "db-chest-fly"],
  lockout: [
    "bench-press", "db-bench-press", "incline-db", "incline-bb-press", "decline-bb-press", "machine-chest-press", "incline-machine-press",
    "push-up", "incline-push-up", "decline-push-up", "weighted-push-up", "diamond-push-up", "floor-press-db", "kb-floor-press",
    "band-chest-press", "close-grip-bench", "chest-dip", "bench-dip", "seated-db-press", "arnold-press", "machine-shoulder-press",
    "landmine-press", "kb-overhead-press", "pike-push-up",
  ],
  row: [
    "lat-pulldown", "neutral-pullup", "chin-up", "assisted-pullup", "chest-supported-row", "single-arm-db-row", "db-bent-over-row",
    "cable-seated-row", "t-bar-row", "pendlay-row", "machine-row", "inverted-row", "kb-gorilla-row", "band-row", "band-pulldown",
    "seal-row", "meadows-row", "face-pull",
  ],
  shrug: ["bb-shrug"],
  squatOnFeet: ["back-squat", "front-squat", "goblet-squat", "kb-goblet-squat", "hack-squat", "pendulum-squat", "bodyweight-squat", "box-squat", "thruster-db", "wall-ball"],
  standingHinge: ["rdl", "db-rdl", "conv-deadlift", "trap-bar-deadlift", "single-leg-rdl", "cable-pull-through", "kb-swing", "sumo-deadlift"],
  splitStance: ["split-squat", "walking-lunge", "reverse-lunge", "sandbag-lunge", "lunge-distance", "bw-split-squat", "bw-reverse-lunge", "chair-split-squat"],
  inPlace: ["split-squat", "reverse-lunge", "bw-split-squat", "bw-reverse-lunge", "chair-split-squat"],
  slowCore: [
    "front-plank", "side-plank", "dead-bug", "hollow-body-hold", "hanging-knee-raise", "hanging-leg-raise", "toes-to-bar",
    "ab-wheel-rollout", "pallof-press", "band-pallof-press", "cable-crunch", "bicycle-crunch", "russian-twist",
  ],
  onBack: ["dead-bug", "hollow-body-hold", "bicycle-crunch"],
  carryInHands: ["farmers-carry", "suitcase-carry", "farmers-carry-distance"],
  walkingCarry: ["farmers-carry", "suitcase-carry", "overhead-carry", "farmers-carry-distance", "backpack-carry"],
  lowered: [
    // Push
    "db-bench-press", "incline-db", "bench-press", "incline-bb-press", "decline-bb-press", "machine-chest-press", "incline-machine-press",
    "push-up", "incline-push-up", "decline-push-up", "weighted-push-up", "diamond-push-up", "pike-push-up", "chest-dip", "bench-dip",
    "low-to-high-fly", "db-chest-fly", "floor-press-db", "kb-floor-press", "close-grip-bench", "seated-db-press", "arnold-press",
    "machine-shoulder-press", "landmine-press", "kb-overhead-press", "lateral-raise", "cable-lateral-raise", "machine-lateral-raise",
    "band-lateral-raise", "front-raise-db", "overhead-cable-ext", "db-overhead-tricep", "skullcrusher",
    // Pull
    "neutral-pullup", "chin-up", "weighted-pull-up", "assisted-pullup", "chest-supported-row", "single-arm-db-row", "db-bent-over-row",
    "t-bar-row", "inverted-row", "kb-gorilla-row", "seal-row", "meadows-row", "db-pullover", "bb-shrug", "rear-delt-fly", "upright-row-cable",
    "bb-bicep-curl", "ez-bar-curl", "db-bicep-curl", "hammer-curl", "incline-db-curl", "preacher-curl", "cable-bicep-curl",
    "concentration-curl", "band-bicep-curl", "reverse-curl", "wrist-curl",
  ],
  supported: ["chest-supported-row", "seal-row", "machine-row", "preacher-curl", "concentration-curl", "incline-db-curl", "reverse-pec-deck", "wrist-curl", "db-pullover"],
  wornWeight: ["weighted-push-up", "weighted-pull-up"],
  kneeTracking: [
    "back-squat", "front-squat", "goblet-squat", "kb-goblet-squat", "hack-squat", "pendulum-squat", "bodyweight-squat", "box-squat",
    "thruster-db", "wall-ball", "leg-press",
  ],
  fromFloor: ["power-clean", "db-snatch"],
  sportOrSwim: ["swim-minutes", "sport-swim", "sport-team", "sport-boxing", "sport-class", "sport-other"],
  frontFoot: [
    "split-squat", "walking-lunge", "reverse-lunge", "sandbag-lunge", "lunge-distance", "bw-split-squat", "bw-reverse-lunge", "chair-split-squat",
    "step-up",
  ],
  bracedTrunk: [
    "front-plank", "side-plank", "dead-bug", "hollow-body-hold", "hanging-knee-raise", "hanging-leg-raise", "toes-to-bar",
    "ab-wheel-rollout", "pallof-press", "band-pallof-press", "cable-crunch", "bicycle-crunch", "russian-twist", "cable-woodchop",
  ],
  wristsOnly: ["wrist-curl"],
  needsKit: [
    "weighted-push-up", "chest-dip", "bench-dip", "weighted-pull-up", "neutral-pullup", "chin-up", "inverted-row", "hanging-knee-raise",
    "hanging-leg-raise", "toes-to-bar", "ab-wheel-rollout", "box-jump", "skipping-rope", "back-extension",
  ],
  hanging: ["hanging-knee-raise", "hanging-leg-raise", "toes-to-bar", "chin-up", "neutral-pullup", "weighted-pull-up"],
  standing: [
    "pallof-press", "band-pallof-press", "cable-woodchop", "med-ball-slam", "med-ball-rotation", "back-squat", "front-squat",
    "goblet-squat", "kb-goblet-squat", "bodyweight-squat", "box-squat", "farmers-carry", "suitcase-carry", "overhead-carry", "sled-push",
    "lateral-raise", "cable-lateral-raise", "band-lateral-raise", "front-raise-db", "handstand-hold", "wall-walk",
  ],
};

const LOADED = new Set(["barbell", "dumbbell", "kettlebell", "machine", "cable", "other"]);
const REPS = new Set(["strength", "bodyweight", "band", "weighted-bodyweight"]);
const NAMED = Object.fromEntries(Object.entries(FIT_FACTS).map(([fact, ids]) => [fact, new Set(ids)])) as Record<string, Set<string>>;

/** Every fact an exercise has: from its data, then from the lists above. */
export function fitFacts(ex: Pick<Exercise, "id" | "equipment" | "trackingType" | "unit">): Set<FitFact> {
  const facts = new Set<FitFact>();
  if (LOADED.has(ex.equipment) || ex.trackingType === "weighted-bodyweight") facts.add("weight");
  if (REPS.has(ex.trackingType) && !ex.unit) facts.add("reps");
  if (ex.trackingType === "cardio" || ex.trackingType === "intervals") facts.add("minutes");
  for (const [fact, ids] of Object.entries(NAMED)) if (ids.has(ex.id)) facts.add(fact as FitFact);
  return facts;
}

// ---------------------------------------------------------------- What each general line needs

/**
 * What a general line needs to be shown: every fact in `all`, at least one in `any` (when given), and none in `not`.
 * A line with no entry here is never shown.
 */
export type LineNeeds = { all?: readonly FitFact[]; any?: readonly FitFact[]; not?: readonly FitFact[] };

/** Key of a general line: `<movement>.<cues|mistakes>.<n>`, as in cues.json `defaults` (n counts from 0). */
export type GeneralLineKey = `${MovementPattern}.${"cues" | "mistakes"}.${number}`;

export const GENERAL_LINE_NEEDS: Readonly<Record<string, LineNeeds>> = {
  // Push
  "push.cues.0": { any: ["chestPress", "chestFly"] }, //                              Set your shoulder blades back and down.
  "push.cues.1": { all: ["reps", "lowered"], not: ["explosive"] }, //                             Lower under control for 2 to 3 seconds.
  // “Drive” and “lockout” are words for pressing a weight: a push-up or dip is left without it.
  "push.cues.2": { all: ["weight", "reps", "lockout"], not: ["explosive"] }, //        Drive smoothly to lockout without shrugging.
  "push.mistakes.0": { all: ["reps", "chestPress"] }, //                               Flaring elbows straight out to 90 degrees.
  "push.mistakes.1": { all: ["weight", "reps", "chestPress"], not: ["explosive", "wornWeight"] }, // Bouncing the weight at the bottom.
  // Pull
  "pull.cues.0": { all: ["row"] }, //                                                  Keep your chest proud and ribs stacked.
  "pull.cues.1": { all: ["row"] }, //                                                  Lead with your elbows, not your wrists.
  "pull.cues.2": { all: ["reps", "lowered"], not: ["explosive"] }, //                             Pause briefly at the squeeze, then lower slowly.
  "pull.mistakes.0": { all: ["weight", "reps"], not: ["explosive", "supported"] }, //               Using momentum from your lower back.
  "pull.mistakes.1": { all: ["reps"], not: ["shrug", "wristsOnly"] }, //                             Shrugging shoulders up toward your ears.
  // Squat
  "squat.cues.0": { all: ["squatOnFeet"] }, //                                         Brace your core and root your whole foot.
  "squat.cues.1": { all: ["kneeTracking"] }, //                                         Track knees over toes as you sit down.
  "squat.cues.2": { all: ["squatOnFeet"], not: ["explosive"] }, //                     Drive up smoothly through mid-foot.
  "squat.mistakes.0": { all: ["squatOnFeet", "standing"] }, //                                     Letting heels lift off the floor.
  "squat.mistakes.1": { all: ["kneeTracking"] }, //                                     Knees caving inward on the way up.
  // Hinge
  "hinge.cues.0": { all: ["standingHinge"] }, //                                       Soften your knees and push your hips straight back.
  "hinge.cues.1": { all: ["standingHinge", "weight"], not: ["explosive"] }, //                             Keep the load close and spine neutral.
  "hinge.cues.2": { all: ["standingHinge"] }, //                                       Drive hips forward to stand tall without leaning back.
  "hinge.mistakes.0": { all: ["weight"], any: ["standingHinge", "fromFloor"] }, //                         Rounding the lower back under load.
  "hinge.mistakes.1": { all: ["standingHinge"] }, //                                   Turning the hinge into a squat.
  // Lunge
  "lunge.cues.0": { all: ["frontFoot"] }, //                                         Keep your torso tall and front foot flat.
  "lunge.cues.1": { all: ["splitStance"] }, //                                         Drop the back knee smoothly under control.
  "lunge.cues.2": { all: ["splitStance", "inPlace"] }, //                              Push through the front foot to return.
  "lunge.mistakes.0": { all: ["frontFoot"] }, //                                     Front heel lifting or knee collapsing inward.
  "lunge.mistakes.1": { all: ["splitStance"] }, //                                     Rushing the lowering phase.
  // Carry
  "carry.cues.0": { all: ["carryInHands"] }, //                                        Stand tall with shoulders packed down.
  "carry.cues.1": { all: ["walkingCarry"] }, //                                        Brace your trunk and avoid leaning to one side.
  "carry.cues.2": { all: ["walkingCarry"] }, //                                        Take short, steady steps.
  "carry.mistakes.0": { all: ["carryInHands"] }, //                                    Leaning sideways or shrugging the traps.
  "carry.mistakes.1": { all: ["walkingCarry"] }, //                                    Taking overly long strides.
  // Core
  "core.cues.0": { all: ["slowCore"] }, //                                             Tuck your ribs down toward your pelvis.
  "core.cues.1": { all: ["bracedTrunk"] }, //                                             Breathe steadily while keeping tension.
  "core.cues.2": { all: ["slowCore", "reps"] }, //                                     Move slowly without swinging.
  "core.mistakes.0": { all: ["onBack"] }, //                                           Arching the lower back off the floor.
  "core.mistakes.1": { all: ["bracedTrunk"] }, //                                         Holding your breath through the set.
  // Cardio
  "cardio.cues.0": { all: ["minutes"], not: ["explosive"] }, //                       Keep an even rhythm you can sustain.
  "cardio.cues.1": { all: ["minutes"] }, //                                            Relax your jaw and shoulders.
  "cardio.cues.2": { all: ["minutes"] }, //                                            Hold steady form as fatigue builds.
  "cardio.mistakes.0": { all: ["minutes"], not: ["explosive", "sportOrSwim"] }, //                   Starting too fast and fading early.
  "cardio.mistakes.1": { all: ["minutes"], not: ["sportOrSwim"] }, //                                        Letting posture collapse late in the effort.
  // Mobility: every library stretch has its own lines; these fit any slow stretch.
  "mobility.cues.0": {}, //                                                            Move slowly to a comfortable end range.
  "mobility.cues.1": {}, //                                                            Breathe out as you ease into the position.
  "mobility.cues.2": {}, //                                                            Keep the movement smooth, never forced.
  "mobility.mistakes.0": {}, //                                                        Bouncing at the end range.
  "mobility.mistakes.1": {}, //                                                        Holding your breath during the stretch.
};

/** Whether the facts meet a line's needs. A line with no entry is never shown. */
export function meetsNeeds(facts: ReadonlySet<FitFact>, needs: LineNeeds | undefined): boolean {
  if (!needs) return false;
  if ((needs.all ?? []).some((f) => !facts.has(f))) return false;
  if (needs.any && !needs.any.some((f) => facts.has(f))) return false;
  return !(needs.not ?? []).some((f) => facts.has(f));
}

// ---------------------------------------------------------------- Applying it

export type FitLine = { key: GeneralLineKey | null; text: string; general: boolean; shown: boolean; needs: LineNeeds | null };

/** Whether the exercise has its own cues or mistakes in the language file (then they are never filtered). */
function ownText(id: string): { cues: boolean; mistakes: boolean } {
  const all = languageResources(FALLBACK_LANGUAGE)["cues"]?.["exercises"] as Record<string, { cues?: unknown; mistakes?: unknown }> | undefined;
  const own = all && Object.hasOwn(all, id) ? all[id] : undefined;
  return { cues: Array.isArray(own?.cues), mistakes: Array.isArray(own?.mistakes) };
}

/**
 * Every cue or mistake line the exercise would show today, each marked shown or withheld. Its own lines are always
 * shown. A general line is shown only when the exercise's facts meet the line's needs. A member's own exercise has
 * only its own cues, so nothing is withheld from it.
 */
export function fitLines(ex: Exercise, field: "cues" | "mistakes", lines: readonly string[]): FitLine[] {
  const own = ex.custom ? { cues: true, mistakes: true } : ownText(ex.id);
  if (own[field]) return lines.map((text) => ({ key: null, text, general: false, shown: true, needs: null }));
  const general = field === "cues" ? DEFAULT_CUES[ex.movementPattern] ?? [] : DEFAULT_MISTAKES[ex.movementPattern] ?? [];
  const facts = fitFacts(ex);
  return lines.map((text) => {
    const n = general.indexOf(text);
    // A line that is not one of its movement's general lines is left as it is (shown).
    if (n < 0) return { key: null, text, general: false, shown: true, needs: null };
    const key = `${ex.movementPattern}.${field}.${n}` as GeneralLineKey;
    const needs = GENERAL_LINE_NEEDS[key] ?? null;
    return { key, text, general: true, shown: meetsNeeds(facts, needs ?? undefined), needs };
  });
}

/** The lines to show: own lines, and the general lines that fit. */
export function fittingLines(ex: Exercise, field: "cues" | "mistakes", lines: readonly string[]): string[] {
  return fitLines(ex, field, lines).filter((l) => l.shown).map((l) => l.text);
}
