import type { MuscleWeight } from "./muscle-regions.ts";
import { formatTrackedWeight, isAssistedExercise, trackingTypeForExercise, type SetUnit, type TrackingType } from "./tracking.ts";
import type { WeightUnit } from "./units.ts";

export type MovementPattern = "push" | "pull" | "squat" | "hinge" | "lunge" | "carry" | "core" | "cardio" | "mobility";
export type MuscleGroup = "chest" | "back" | "shoulders" | "arms" | "legs" | "glutes" | "core" | "full_body";
export type MuscleZone =
  | "chest"
  | "front_delts"
  | "side_delts"
  | "rear_delts"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abs"
  | "obliques"
  | "quads"
  | "upper_back"
  | "lats"
  | "lower_back"
  | "glutes"
  | "hamstrings"
  | "calves";
export type EquipmentType = "barbell" | "dumbbell" | "kettlebell" | "machine" | "cable" | "bodyweight" | "band" | "other";
export type ExerciseType = "strength" | "cardio" | "mobility";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type PoseKey =
  | "bench"
  | "press"
  | "pushup"
  | "fly"
  | "dip"
  | "row"
  | "pulldown"
  | "pullup"
  | "curl"
  | "tricep"
  | "squat"
  | "hinge"
  | "lunge"
  | "leg_ext"
  | "calf"
  | "carry"
  | "plank"
  | "crunch"
  | "twist"
  | "run"
  | "bike"
  | "row_erg"
  | "jump"
  | "stretch";

export type Exercise = {
  id: string;
  name: string;
  movementPattern: MovementPattern;
  muscleGroup: MuscleGroup;
  primaryMuscles: MuscleZone[];
  secondaryMuscles: MuscleZone[];
  equipment: EquipmentType;
  type: ExerciseType;
  trackingType: TrackingType;
  difficulty: Difficulty;
  isLower: boolean;
  pose: PoseKey;
  cues: string[];
  mistakes: string[];
  /** A short safety note, shown with the cues. */
  safety?: string | undefined;
  /** An at-home option (a sturdy table, a door, a towel). Only bodyweight plans pick it: with kit there is a better choice. */
  home?: boolean | undefined;
  /** A member's own exercise (custom-exercises.ts). Private to them. */
  custom?: boolean | undefined;
  /** Weight is assistance taken off, as on an assisted pull-up machine. */
  assisted?: boolean | undefined;
  /** What the reps input counts when it is not reps or seconds. */
  unit?: SetUnit | undefined;
  /** For event plans: the generated gym plan never picks it. */
  event?: boolean | undefined;
  /** A custom exercise's own muscle weights by body region (muscle-regions.ts). Built-in ones work theirs out. */
  regions?: MuscleWeight[] | undefined;
};

export const MUSCLE_GROUPS: ReadonlyArray<{ id: MuscleGroup; label: string }> = [
  { id: "chest", label: "Chest" },
  { id: "back", label: "Back" },
  { id: "shoulders", label: "Shoulders" },
  { id: "arms", label: "Arms" },
  { id: "legs", label: "Legs" },
  { id: "glutes", label: "Glutes" },
  { id: "core", label: "Core" },
  { id: "full_body", label: "Full body" },
];

export const EQUIPMENT_TYPES: ReadonlyArray<{ id: EquipmentType; label: string }> = [
  { id: "barbell", label: "Barbell" },
  { id: "dumbbell", label: "Dumbbell" },
  { id: "kettlebell", label: "Kettlebell" },
  { id: "machine", label: "Machine" },
  { id: "cable", label: "Cable" },
  { id: "bodyweight", label: "Bodyweight" },
  { id: "band", label: "Band" },
];

export const ALL_EQUIPMENT: EquipmentType[] = EQUIPMENT_TYPES.map((e) => e.id);

export const EXERCISE_TYPES: ReadonlyArray<{ id: ExerciseType; label: string }> = [
  { id: "strength", label: "Strength" },
  { id: "cardio", label: "Cardio" },
  { id: "mobility", label: "Mobility" },
];

export const MOVEMENT_PATTERNS: ReadonlyArray<{ id: MovementPattern; label: string }> = [
  { id: "squat", label: "Squat" },
  { id: "hinge", label: "Hinge" },
  { id: "push", label: "Push" },
  { id: "pull", label: "Pull" },
  { id: "lunge", label: "Lunge" },
  { id: "carry", label: "Carry" },
  { id: "core", label: "Core" },
  { id: "cardio", label: "Cardio" },
  { id: "mobility", label: "Mobility" },
];

export const DIFFICULTIES: ReadonlyArray<{ id: Difficulty; label: string }> = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

export const MUSCLE_LABELS: Record<MuscleZone, string> = {
  chest: "Chest",
  front_delts: "Front shoulders",
  side_delts: "Side shoulders",
  rear_delts: "Rear shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  abs: "Abs",
  obliques: "Obliques",
  quads: "Quads",
  upper_back: "Upper back",
  lats: "Lats",
  lower_back: "Lower back",
  glutes: "Glutes",
  hamstrings: "Hamstrings",
  calves: "Calves",
};

export const DEFAULT_CUES: Record<MovementPattern, string[]> = {
  push: ["Set your shoulder blades back and down.", "Lower under control for 2 to 3 seconds.", "Drive smoothly to lockout without shrugging."],
  pull: ["Keep your chest proud and ribs stacked.", "Lead with your elbows, not your wrists.", "Pause briefly at the squeeze, then lower slowly."],
  squat: ["Brace your core and root your whole foot.", "Track knees over toes as you sit down.", "Drive up smoothly through mid-foot."],
  hinge: ["Soften your knees and push your hips straight back.", "Keep the load close and spine neutral.", "Drive hips forward to stand tall without leaning back."],
  lunge: ["Keep your torso tall and front foot flat.", "Drop the back knee smoothly under control.", "Push through the front foot to return."],
  carry: ["Stand tall with shoulders packed down.", "Brace your trunk and avoid leaning to one side.", "Take short, steady steps."],
  core: ["Tuck your ribs down toward your pelvis.", "Breathe steadily while keeping tension.", "Move slowly without swinging."],
  cardio: ["Keep an even rhythm you can sustain.", "Relax your jaw and shoulders.", "Hold steady form as fatigue builds."],
  mobility: ["Move slowly to a comfortable end range.", "Breathe out as you ease into the position.", "Keep the movement smooth, never forced."],
};

export const DEFAULT_MISTAKES: Record<MovementPattern, string[]> = {
  push: ["Flaring elbows straight out to 90 degrees.", "Bouncing the weight at the bottom."],
  pull: ["Using momentum from your lower back.", "Shrugging shoulders up toward your ears."],
  squat: ["Letting heels lift off the floor.", "Knees caving inward on the way up."],
  hinge: ["Rounding the lower back under load.", "Turning the hinge into a squat."],
  lunge: ["Front heel lifting or knee collapsing inward.", "Rushing the lowering phase."],
  carry: ["Leaning sideways or shrugging the traps.", "Taking overly long strides."],
  core: ["Arching the lower back off the floor.", "Holding your breath through the set."],
  cardio: ["Starting too fast and fading early.", "Letting posture collapse late in the effort."],
  mobility: ["Bouncing at the end range.", "Holding your breath during the stretch."],
};

type Row = [
  id: string,
  name: string,
  pattern: MovementPattern,
  group: MuscleGroup,
  primary: MuscleZone[],
  secondary: MuscleZone[],
  equipment: EquipmentType,
  type: ExerciseType,
  difficulty: Difficulty,
  pose: PoseKey,
  cues?: string[],
  mistakes?: string[],
];

const ROWS: Row[] = [
  // CHEST (20)
  ["bench-press", "Barbell Bench Press", "push", "chest", ["chest"], ["triceps", "front_delts"], "barbell", "strength", "intermediate", "bench", ["Plant feet flat and pull shoulder blades together.", "Lower the bar to mid-chest with elbows around 45 degrees.", "Press up and slightly back to lockout."], ["Bouncing the bar off your chest.", "Lifting your hips off the bench."]],
  ["incline-db", "Incline Dumbbell Press", "push", "chest", ["chest", "front_delts"], ["triceps"], "dumbbell", "strength", "beginner", "bench", ["Set the bench to 30 degrees.", "Lower dumbbells to the outer chest with control.", "Press up smoothly without clanging the weights."], ["Setting the bench too steep so shoulders take over.", "Dropping elbows too far behind the torso."]],
  ["db-bench-press", "Dumbbell Bench Press", "push", "chest", ["chest"], ["triceps", "front_delts"], "dumbbell", "strength", "beginner", "bench"],
  ["incline-bb-press", "Incline Barbell Press", "push", "chest", ["chest", "front_delts"], ["triceps"], "barbell", "strength", "intermediate", "bench"],
  ["decline-bb-press", "Decline Barbell Press", "push", "chest", ["chest"], ["triceps", "front_delts"], "barbell", "strength", "intermediate", "bench"],
  ["machine-chest-press", "Machine Chest Press", "push", "chest", ["chest"], ["triceps", "front_delts"], "machine", "strength", "beginner", "bench"],
  ["incline-machine-press", "Incline Machine Press", "push", "chest", ["chest", "front_delts"], ["triceps"], "machine", "strength", "beginner", "bench"],
  ["push-up", "Push-up", "push", "chest", ["chest"], ["triceps", "front_delts", "abs"], "bodyweight", "strength", "beginner", "pushup"],
  ["incline-push-up", "Incline Push-up", "push", "chest", ["chest"], ["triceps", "abs"], "bodyweight", "strength", "beginner", "pushup"],
  ["decline-push-up", "Decline Push-up", "push", "chest", ["chest", "front_delts"], ["triceps", "abs"], "bodyweight", "strength", "intermediate", "pushup"],
  ["weighted-push-up", "Weighted Push-up", "push", "chest", ["chest"], ["triceps", "abs"], "bodyweight", "strength", "advanced", "pushup"],
  ["chest-dip", "Chest Dip", "push", "chest", ["chest", "triceps"], ["front_delts"], "bodyweight", "strength", "intermediate", "dip"],
  ["cable-chest-fly", "Cable Chest Fly", "push", "chest", ["chest"], ["front_delts"], "cable", "strength", "beginner", "fly"],
  ["low-to-high-fly", "Low-to-High Cable Fly", "push", "chest", ["chest", "front_delts"], ["biceps"], "cable", "strength", "beginner", "fly"],
  ["high-to-low-fly", "High-to-Low Cable Fly", "push", "chest", ["chest"], ["front_delts"], "cable", "strength", "beginner", "fly"],
  ["pec-deck-fly", "Pec Deck Machine Fly", "push", "chest", ["chest"], ["front_delts"], "machine", "strength", "beginner", "fly"],
  ["db-chest-fly", "Dumbbell Chest Fly", "push", "chest", ["chest"], ["front_delts"], "dumbbell", "strength", "beginner", "fly"],
  ["floor-press-db", "Dumbbell Floor Press", "push", "chest", ["chest", "triceps"], ["front_delts"], "dumbbell", "strength", "beginner", "bench"],
  ["band-chest-press", "Band Chest Press", "push", "chest", ["chest"], ["triceps", "front_delts"], "band", "strength", "beginner", "pushup"],
  ["kb-floor-press", "Kettlebell Floor Press", "push", "chest", ["chest", "triceps"], ["front_delts"], "kettlebell", "strength", "beginner", "bench"],

  // BACK (26)
  ["barbell-row", "Barbell Row", "pull", "back", ["upper_back", "lats"], ["biceps", "lower_back"], "barbell", "strength", "intermediate", "row", ["Hinge to roughly 45 degrees with a flat back.", "Pull the bar to your lower ribs.", "Lower smoothly without losing your brace."], ["Jerking the bar with your lower back.", "Standing too upright so the range shrinks."]],
  ["lat-pulldown", "Lat Pulldown", "pull", "back", ["lats"], ["biceps", "upper_back"], "cable", "strength", "beginner", "pulldown"],
  ["weighted-pull-up", "Weighted Pull-up", "pull", "back", ["lats", "upper_back"], ["biceps", "forearms"], "bodyweight", "strength", "advanced", "pullup", ["Start from a controlled dead hang.", "Drive elbows down toward your hips.", "Lower all the way down with control."], ["Kipping or swinging legs for momentum.", "Stopping halfway down."]],
  ["neutral-pullup", "Neutral-Grip Pull-up", "pull", "back", ["lats", "upper_back"], ["biceps"], "bodyweight", "strength", "intermediate", "pullup"],
  ["chin-up", "Chin-up", "pull", "back", ["lats", "biceps"], ["upper_back"], "bodyweight", "strength", "intermediate", "pullup"],
  ["assisted-pullup", "Machine Assisted Pull-up", "pull", "back", ["lats"], ["biceps", "upper_back"], "machine", "strength", "beginner", "pullup"],
  ["table-row", "Table Inverted Row", "pull", "back", ["upper_back", "lats"], ["biceps", "abs"], "bodyweight", "strength", "beginner", "row", ["Lie under a sturdy table, hands on the edge, shoulder-width.", "Body straight from heels to head.", "Pull your chest to the table, then lower slowly."], ["Hips sagging.", "Shrugging up to your ears."]],
  ["towel-door-row", "Towel Door Row", "pull", "back", ["upper_back", "lats"], ["biceps"], "bodyweight", "strength", "beginner", "row", ["Loop a towel round both handles of a closed door.", "Hold the ends, feet near the door, lean back with straight arms.", "Pull your chest to the door, then lower slowly."], ["Bending at the hips instead of staying straight.", "Letting go at the bottom."]],
  ["door-frame-row", "Door Frame Row", "pull", "back", ["lats", "upper_back"], ["biceps"], "bodyweight", "strength", "beginner", "row", ["Grip a door frame with one hand at chest height.", "Feet close to the frame, lean back until your arm is straight.", "Pull yourself in, then lower slowly. Swap sides."], ["Twisting to pull with the body.", "Leaning back too far on the first set."]],
  ["chest-supported-row", "Chest-Supported DB Row", "pull", "back", ["upper_back", "lats"], ["biceps", "rear_delts"], "dumbbell", "strength", "beginner", "row"],
  ["single-arm-db-row", "Single-Arm Dumbbell Row", "pull", "back", ["lats", "upper_back"], ["biceps"], "dumbbell", "strength", "beginner", "row"],
  ["db-bent-over-row", "Dumbbell Bent-Over Row", "pull", "back", ["upper_back", "lats"], ["biceps", "rear_delts", "lower_back"], "dumbbell", "strength", "beginner", "row"],
  ["cable-seated-row", "Seated Cable Row", "pull", "back", ["upper_back", "lats"], ["biceps", "rear_delts"], "cable", "strength", "beginner", "row"],
  ["t-bar-row", "T-Bar Row", "pull", "back", ["upper_back", "lats"], ["biceps", "lower_back"], "barbell", "strength", "intermediate", "row"],
  ["pendlay-row", "Pendlay Row", "pull", "back", ["upper_back", "lats"], ["lower_back", "biceps"], "barbell", "strength", "advanced", "row"],
  ["machine-row", "Seated Machine Row", "pull", "back", ["upper_back", "lats"], ["biceps"], "machine", "strength", "beginner", "row"],
  ["straight-arm-pulldown", "Straight-Arm Pulldown", "pull", "back", ["lats"], ["triceps", "abs"], "cable", "strength", "beginner", "pulldown"],
  ["inverted-row", "Inverted Bodyweight Row", "pull", "back", ["upper_back", "lats"], ["biceps", "abs"], "bodyweight", "strength", "beginner", "row"],
  ["kb-gorilla-row", "Kettlebell Gorilla Row", "pull", "back", ["lats", "upper_back"], ["lower_back", "biceps"], "kettlebell", "strength", "intermediate", "row"],
  ["band-row", "Seated Band Row", "pull", "back", ["upper_back", "lats"], ["biceps"], "band", "strength", "beginner", "row"],
  ["band-pulldown", "Band Lat Pulldown", "pull", "back", ["lats"], ["biceps"], "band", "strength", "beginner", "pulldown"],
  ["seal-row", "Barbell Seal Row", "pull", "back", ["upper_back", "lats"], ["biceps", "rear_delts"], "barbell", "strength", "intermediate", "row"],
  ["meadows-row", "Landmine Single-Arm Row", "pull", "back", ["lats", "upper_back"], ["biceps", "forearms"], "barbell", "strength", "intermediate", "row"],
  ["back-extension", "45-Degree Back Extension", "hinge", "back", ["lower_back", "glutes"], ["hamstrings"], "bodyweight", "strength", "beginner", "hinge"],
  ["db-pullover", "Dumbbell Pullover", "pull", "back", ["lats", "chest"], ["triceps"], "dumbbell", "strength", "intermediate", "fly"],
  ["bb-shrug", "Barbell Shrug", "pull", "back", ["upper_back"], ["forearms"], "barbell", "strength", "beginner", "carry"],

  // SHOULDERS (18)
  ["ohp", "Overhead Press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps", "abs"], "barbell", "strength", "intermediate", "press", ["Squeeze glutes and brace your ribs down.", "Press the bar straight up, moving your head slightly back then through.", "Lock out directly over mid-foot."], ["Leaning far back into the lower spine.", "Pressing the bar out in front of your face."]],
  ["seated-db-press", "Seated Dumbbell Press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps"], "dumbbell", "strength", "beginner", "press"],
  ["arnold-press", "Arnold Dumbbell Press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps"], "dumbbell", "strength", "intermediate", "press"],
  ["machine-shoulder-press", "Machine Shoulder Press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps"], "machine", "strength", "beginner", "press"],
  ["landmine-press", "Half-Kneeling Landmine Press", "push", "shoulders", ["front_delts", "chest"], ["triceps", "abs"], "barbell", "strength", "beginner", "press"],
  ["push-press", "Barbell Push Press", "push", "shoulders", ["front_delts", "quads"], ["triceps", "glutes"], "barbell", "strength", "advanced", "press"],
  ["kb-overhead-press", "Single-Arm Kettlebell Press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps", "abs"], "kettlebell", "strength", "intermediate", "press"],
  ["pike-push-up", "Pike Push-up", "push", "shoulders", ["front_delts", "triceps"], ["upper_back"], "bodyweight", "strength", "intermediate", "pushup"],
  ["lateral-raise", "Lateral Raise", "push", "shoulders", ["side_delts"], ["upper_back"], "dumbbell", "strength", "beginner", "fly"],
  ["cable-lateral-raise", "Cable Lateral Raise", "push", "shoulders", ["side_delts"], ["upper_back"], "cable", "strength", "beginner", "fly"],
  ["machine-lateral-raise", "Machine Lateral Raise", "push", "shoulders", ["side_delts"], ["upper_back"], "machine", "strength", "beginner", "fly"],
  ["band-lateral-raise", "Band Lateral Raise", "push", "shoulders", ["side_delts"], ["upper_back"], "band", "strength", "beginner", "fly"],
  ["face-pull", "Cable Face Pull", "pull", "shoulders", ["rear_delts", "upper_back"], ["biceps"], "cable", "strength", "beginner", "row"],
  ["rear-delt-fly", "Dumbbell Rear Delt Fly", "pull", "shoulders", ["rear_delts", "upper_back"], ["lats"], "dumbbell", "strength", "beginner", "fly"],
  ["reverse-pec-deck", "Reverse Pec Deck Fly", "pull", "shoulders", ["rear_delts", "upper_back"], [], "machine", "strength", "beginner", "fly"],
  ["band-pull-apart", "Band Pull-Apart", "pull", "shoulders", ["rear_delts", "upper_back"], [], "band", "strength", "beginner", "fly"],
  ["upright-row-cable", "Cable Upright Row", "pull", "shoulders", ["side_delts", "upper_back"], ["biceps"], "cable", "strength", "intermediate", "row"],
  ["front-raise-db", "Dumbbell Front Raise", "push", "shoulders", ["front_delts"], ["side_delts"], "dumbbell", "strength", "beginner", "press"],

  // ARMS (20)
  ["bb-bicep-curl", "Barbell Bicep Curl", "pull", "arms", ["biceps"], ["forearms"], "barbell", "strength", "beginner", "curl"],
  ["ez-bar-curl", "EZ-Bar Curl", "pull", "arms", ["biceps"], ["forearms"], "barbell", "strength", "beginner", "curl"],
  ["db-bicep-curl", "Alternating Dumbbell Curl", "pull", "arms", ["biceps"], ["forearms"], "dumbbell", "strength", "beginner", "curl"],
  ["hammer-curl", "Dumbbell Hammer Curl", "pull", "arms", ["biceps", "forearms"], [], "dumbbell", "strength", "beginner", "curl"],
  ["incline-db-curl", "Incline Dumbbell Curl", "pull", "arms", ["biceps"], ["forearms"], "dumbbell", "strength", "intermediate", "curl"],
  ["preacher-curl", "Machine Preacher Curl", "pull", "arms", ["biceps"], ["forearms"], "machine", "strength", "beginner", "curl"],
  ["cable-bicep-curl", "Cable Bicep Curl", "pull", "arms", ["biceps"], ["forearms"], "cable", "strength", "beginner", "curl"],
  ["concentration-curl", "Concentration Curl", "pull", "arms", ["biceps"], ["forearms"], "dumbbell", "strength", "beginner", "curl"],
  ["band-bicep-curl", "Band Bicep Curl", "pull", "arms", ["biceps"], ["forearms"], "band", "strength", "beginner", "curl"],
  ["cable-tricep-pushdown", "Cable Tricep Pushdown", "push", "arms", ["triceps"], [], "cable", "strength", "beginner", "tricep"],
  ["rope-tricep-pushdown", "Rope Tricep Pushdown", "push", "arms", ["triceps"], [], "cable", "strength", "beginner", "tricep"],
  ["overhead-cable-ext", "Overhead Cable Tricep Extension", "push", "arms", ["triceps"], [], "cable", "strength", "beginner", "tricep"],
  ["db-overhead-tricep", "Dumbbell Overhead Tricep Extension", "push", "arms", ["triceps"], [], "dumbbell", "strength", "beginner", "tricep"],
  ["skullcrusher", "EZ-Bar Skullcrusher", "push", "arms", ["triceps"], ["forearms"], "barbell", "strength", "intermediate", "tricep"],
  ["close-grip-bench", "Close-Grip Barbell Bench Press", "push", "arms", ["triceps", "chest"], ["front_delts"], "barbell", "strength", "intermediate", "bench"],
  ["bench-dip", "Bench Tricep Dip", "push", "arms", ["triceps"], ["front_delts", "chest"], "bodyweight", "strength", "beginner", "dip"],
  ["diamond-push-up", "Diamond Push-up", "push", "arms", ["triceps", "chest"], ["front_delts"], "bodyweight", "strength", "intermediate", "pushup"],
  ["band-tricep-pushdown", "Band Tricep Pushdown", "push", "arms", ["triceps"], [], "band", "strength", "beginner", "tricep"],
  ["reverse-curl", "Barbell Reverse Curl", "pull", "arms", ["forearms", "biceps"], [], "barbell", "strength", "beginner", "curl"],
  ["wrist-curl", "Dumbbell Wrist Curl", "pull", "arms", ["forearms"], [], "dumbbell", "strength", "beginner", "curl"],

  // LEGS (34)
  ["back-squat", "Back Squat", "squat", "legs", ["quads", "glutes"], ["hamstrings", "lower_back", "abs"], "barbell", "strength", "intermediate", "squat", ["Set the bar snugly on your upper back and brace.", "Sit down between your hips while keeping knees tracking over toes.", "Drive up smoothly through the whole foot."], ["Heels lifting off the floor.", "Knees caving inward out of the bottom."]],
  ["front-squat", "Front Squat", "squat", "legs", ["quads"], ["glutes", "abs", "upper_back"], "barbell", "strength", "advanced", "squat"],
  ["goblet-squat", "Goblet Squat", "squat", "legs", ["quads", "glutes"], ["abs"], "dumbbell", "strength", "beginner", "squat"],
  ["kb-goblet-squat", "Kettlebell Goblet Squat", "squat", "legs", ["quads", "glutes"], ["abs"], "kettlebell", "strength", "beginner", "squat"],
  ["hack-squat", "Machine Hack Squat", "squat", "legs", ["quads"], ["glutes"], "machine", "strength", "beginner", "squat"],
  ["leg-press", "45-Degree Leg Press", "squat", "legs", ["quads", "glutes"], ["hamstrings"], "machine", "strength", "beginner", "squat"],
  ["pendulum-squat", "Pendulum Squat", "squat", "legs", ["quads"], ["glutes"], "machine", "strength", "intermediate", "squat"],
  ["bodyweight-squat", "Bodyweight Squat", "squat", "legs", ["quads", "glutes"], ["abs"], "bodyweight", "strength", "beginner", "squat"],
  ["box-squat", "Barbell Box Squat", "squat", "legs", ["quads", "glutes"], ["hamstrings"], "barbell", "strength", "intermediate", "squat"],
  ["rdl", "Romanian Deadlift", "hinge", "legs", ["hamstrings", "glutes"], ["lower_back", "forearms"], "barbell", "strength", "intermediate", "hinge", ["Unlock knees slightly and push hips straight back.", "Keep the bar skimming your thighs and shins.", "Stand tall by driving your hips forward."], ["Rounding your lower back to reach lower.", "Letting the bar drift away from your legs."]],
  ["db-rdl", "Dumbbell Romanian Deadlift", "hinge", "legs", ["hamstrings", "glutes"], ["lower_back"], "dumbbell", "strength", "beginner", "hinge"],
  ["conv-deadlift", "Conventional Deadlift", "hinge", "legs", ["hamstrings", "glutes", "lower_back"], ["quads", "upper_back", "forearms"], "barbell", "strength", "advanced", "hinge"],
  ["trap-bar-deadlift", "Trap Bar Deadlift", "hinge", "legs", ["quads", "glutes", "hamstrings"], ["lower_back", "upper_back"], "barbell", "strength", "intermediate", "hinge"],
  ["single-leg-rdl", "Single-Leg Dumbbell RDL", "hinge", "legs", ["hamstrings", "glutes"], ["abs", "calves"], "dumbbell", "strength", "intermediate", "hinge"],
  ["split-squat", "Bulgarian Split Squat", "lunge", "legs", ["quads", "glutes"], ["hamstrings", "abs"], "dumbbell", "strength", "intermediate", "lunge"],
  ["walking-lunge", "Dumbbell Walking Lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings", "calves"], "dumbbell", "strength", "beginner", "lunge"],
  ["reverse-lunge", "Reverse Lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings"], "dumbbell", "strength", "beginner", "lunge"],
  ["step-up", "Dumbbell Step-Up", "lunge", "legs", ["quads", "glutes"], ["calves"], "dumbbell", "strength", "beginner", "lunge"],
  ["leg-extension", "Seated Leg Extension", "squat", "legs", ["quads"], [], "machine", "strength", "beginner", "leg_ext"],
  ["leg-curl", "Seated Leg Curl", "hinge", "legs", ["hamstrings"], ["calves"], "machine", "strength", "beginner", "leg_ext"],
  ["lying-leg-curl", "Lying Leg Curl", "hinge", "legs", ["hamstrings"], ["calves"], "machine", "strength", "beginner", "leg_ext"],
  ["bw-split-squat", "Bodyweight Split Squat", "lunge", "legs", ["quads", "glutes"], ["hamstrings"], "bodyweight", "strength", "beginner", "lunge", ["Long stance, back heel up.", "Lower straight down until both knees are near 90 degrees.", "Push through the front foot to stand. Do all reps, then swap."], ["Front knee caving in.", "Leaning far forward."]],
  ["bw-reverse-lunge", "Bodyweight Reverse Lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings"], "bodyweight", "strength", "beginner", "lunge", ["Step back and lower the back knee towards the floor.", "Keep your weight in the front foot.", "Drive back up to standing."], ["Short steps that push the knee far past the toes.", "Dropping the back knee hard."]],
  ["chair-split-squat", "Rear-Foot-Elevated Split Squat", "lunge", "legs", ["quads", "glutes"], ["hamstrings"], "bodyweight", "strength", "intermediate", "lunge", ["Back foot on a chair or sofa behind you.", "Lower until your front thigh is near level.", "Push through the front foot to stand. Swap sides."], ["Standing too close to the chair.", "Bouncing at the bottom."]],
  ["sissy-squat", "Assisted Sissy Squat", "squat", "legs", ["quads"], ["abs"], "bodyweight", "strength", "intermediate", "squat", ["Hold a door frame with one hand, feet hip-width.", "Rise onto your toes and let your knees travel forward as you lean back.", "Go only as low as feels good, then drive back up."], ["Bending at the hips.", "Dropping too low too soon."]],
  ["bw-single-leg-rdl", "Bodyweight Single-Leg RDL", "hinge", "legs", ["hamstrings", "glutes"], ["abs"], "bodyweight", "strength", "beginner", "hinge", ["Stand on one leg, slight bend in the knee.", "Hinge at the hip, back leg reaching behind you.", "Feel the stretch, then stand tall by squeezing your glute."], ["Rounding the back.", "Twisting the hips open."]],
  ["sliding-leg-curl", "Sliding Leg Curl", "hinge", "legs", ["hamstrings"], ["glutes", "abs"], "bodyweight", "strength", "beginner", "leg_ext", ["Lie on your back, heels on a towel or in socks on a smooth floor.", "Lift your hips, then slide your heels out until your legs are nearly straight.", "Pull your heels back in, hips up the whole time."], ["Hips dropping as you slide out.", "Going too far too soon."]],
  ["nordic-negative", "Nordic Curl Negative", "hinge", "legs", ["hamstrings"], ["glutes"], "bodyweight", "strength", "intermediate", "leg_ext", ["Kneel on a cushion, heels anchored under a heavy sofa or held by someone.", "Body straight, lower forward as slowly as you can.", "Catch yourself with your hands, push back up. Lowering only."], ["Bending at the hips.", "Dropping fast at the end."]],
  ["hamstring-walkout", "Hamstring Walkout", "hinge", "legs", ["hamstrings"], ["glutes", "abs"], "bodyweight", "strength", "beginner", "hinge", ["Start in a glute bridge.", "Walk your heels out in small steps, hips up.", "Walk back in and lower. That is one rep."], ["Hips dropping as you walk out.", "Big steps."]],
  ["nordic-curl", "Nordic Hamstring Curl", "hinge", "legs", ["hamstrings"], ["glutes", "abs"], "bodyweight", "strength", "advanced", "leg_ext"],
  ["calf-raise", "Standing Calf Raise", "squat", "legs", ["calves"], [], "machine", "strength", "beginner", "calf"],
  ["seated-calf-raise", "Seated Calf Raise", "squat", "legs", ["calves"], [], "machine", "strength", "beginner", "calf"],
  ["single-leg-db-calf-raise", "Single-Leg Dumbbell Calf Raise", "squat", "legs", ["calves"], [], "dumbbell", "strength", "beginner", "calf"],
  ["leg-press-calf-raise", "Leg Press Calf Raise", "squat", "legs", ["calves"], [], "machine", "strength", "beginner", "calf"],

  // GLUTES (10)
  ["hip-thrust", "Barbell Hip Thrust", "hinge", "glutes", ["glutes"], ["hamstrings", "quads"], "barbell", "strength", "intermediate", "hinge"],
  ["glute-bridge", "Bodyweight Glute Bridge", "hinge", "glutes", ["glutes"], ["hamstrings", "abs"], "bodyweight", "strength", "beginner", "hinge"],
  ["single-leg-bridge", "Single-Leg Glute Bridge", "hinge", "glutes", ["glutes"], ["hamstrings", "abs"], "bodyweight", "strength", "intermediate", "hinge"],
  ["cable-pull-through", "Cable Pull-Through", "hinge", "glutes", ["glutes", "hamstrings"], ["lower_back"], "cable", "strength", "beginner", "hinge"],
  ["kb-swing", "Kettlebell Swing", "hinge", "glutes", ["glutes", "hamstrings"], ["lower_back", "abs"], "kettlebell", "strength", "intermediate", "hinge"],
  ["cable-glute-kickback", "Cable Glute Kickback", "hinge", "glutes", ["glutes"], ["hamstrings"], "cable", "strength", "beginner", "lunge"],
  ["hip-abduction", "Seated Hip Abduction Machine", "lunge", "glutes", ["glutes"], [], "machine", "strength", "beginner", "leg_ext"],
  ["banded-lateral-walk", "Banded Monster Walk", "lunge", "glutes", ["glutes"], ["quads"], "band", "strength", "beginner", "lunge"],
  ["sumo-deadlift", "Sumo Deadlift", "hinge", "glutes", ["glutes", "quads", "hamstrings"], ["lower_back"], "barbell", "strength", "advanced", "hinge"],
  ["curtsy-lunge", "Dumbbell Curtsy Lunge", "lunge", "glutes", ["glutes", "quads"], ["hamstrings"], "dumbbell", "strength", "beginner", "lunge"],

  // CORE & CARRIES (16)
  ["front-plank", "Forearm Plank", "core", "core", ["abs"], ["obliques", "front_delts"], "bodyweight", "strength", "beginner", "plank"],
  ["side-plank", "Side Plank", "core", "core", ["obliques", "abs"], ["glutes"], "bodyweight", "strength", "beginner", "plank"],
  ["dead-bug", "Dead Bug", "core", "core", ["abs"], ["obliques"], "bodyweight", "strength", "beginner", "crunch"],
  ["hollow-body-hold", "Hollow Body Hold", "core", "core", ["abs"], ["obliques", "quads"], "bodyweight", "strength", "intermediate", "crunch"],
  ["hanging-knee-raise", "Hanging Knee Raise", "core", "core", ["abs"], ["forearms"], "bodyweight", "strength", "intermediate", "pullup"],
  ["hanging-leg-raise", "Hanging Straight-Leg Raise", "core", "core", ["abs"], ["forearms", "obliques"], "bodyweight", "strength", "advanced", "pullup"],
  ["cable-crunch", "Kneeling Cable Crunch", "core", "core", ["abs"], ["obliques"], "cable", "strength", "beginner", "crunch"],
  ["pallof-press", "Cable Pallof Press", "core", "core", ["obliques", "abs"], [], "cable", "strength", "beginner", "twist"],
  ["band-pallof-press", "Band Pallof Press", "core", "core", ["obliques", "abs"], [], "band", "strength", "beginner", "twist"],
  ["cable-woodchop", "Cable Woodchop", "core", "core", ["obliques", "abs"], ["front_delts"], "cable", "strength", "intermediate", "twist"],
  ["ab-wheel-rollout", "Ab Wheel Rollout", "core", "core", ["abs"], ["lats", "front_delts"], "bodyweight", "strength", "advanced", "plank"],
  ["bicycle-crunch", "Bicycle Crunch", "core", "core", ["abs", "obliques"], [], "bodyweight", "strength", "beginner", "crunch"],
  ["russian-twist", "Russian Twist", "core", "core", ["obliques", "abs"], [], "bodyweight", "strength", "beginner", "twist"],
  ["farmers-carry", "Dumbbell Farmer’s Carry", "carry", "full_body", ["forearms", "upper_back", "abs"], ["glutes", "calves"], "dumbbell", "strength", "beginner", "carry"],
  ["suitcase-carry", "Kettlebell Suitcase Carry", "carry", "core", ["obliques", "forearms"], ["upper_back", "abs"], "kettlebell", "strength", "beginner", "carry"],
  ["overhead-carry", "Kettlebell Overhead Carry", "carry", "full_body", ["front_delts", "abs"], ["upper_back", "triceps"], "kettlebell", "strength", "intermediate", "carry"],

  // FULL BODY & CONDITIONING / CARDIO (14)
  ["run-thresh", "Threshold Intervals (4 x 1km)", "cardio", "full_body", ["quads", "calves", "hamstrings"], ["glutes", "abs"], "bodyweight", "cardio", "intermediate", "run"],
  ["run-z2", "Zone 2 Aerobic Run", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run"],
  ["tempo-run", "Tempo Run (20 min)", "cardio", "full_body", ["quads", "calves", "hamstrings"], ["glutes"], "bodyweight", "cardio", "intermediate", "run"],
  ["hill-sprints", "Hill Sprints", "cardio", "full_body", ["glutes", "quads", "calves"], ["hamstrings"], "bodyweight", "cardio", "advanced", "run"],
  ["zone2-bike", "Zone 2 Stationary Bike", "cardio", "legs", ["quads", "glutes"], ["calves"], "machine", "cardio", "beginner", "bike"],
  ["assault-bike-intervals", "Air Bike Intervals", "cardio", "full_body", ["quads", "front_delts"], ["glutes", "upper_back"], "machine", "cardio", "intermediate", "bike"],
  ["rowing-erg", "Rowing Machine (2km / Intervals)", "cardio", "full_body", ["lats", "quads", "upper_back"], ["hamstrings", "biceps"], "machine", "cardio", "beginner", "row_erg"],
  ["ski-erg", "SkiErg Intervals", "cardio", "full_body", ["lats", "triceps", "abs"], ["glutes"], "machine", "cardio", "intermediate", "row_erg"],
  ["skipping-rope", "Skipping Rope", "cardio", "full_body", ["calves", "quads"], ["forearms"], "bodyweight", "cardio", "beginner", "jump"],
  ["box-jump", "Box Jump", "squat", "full_body", ["quads", "glutes", "calves"], ["hamstrings"], "bodyweight", "cardio", "intermediate", "jump"],
  ["burpee", "Burpee", "cardio", "full_body", ["chest", "quads", "abs"], ["front_delts", "triceps"], "bodyweight", "cardio", "intermediate", "jump"],
  ["sled-push", "Sled Push", "carry", "full_body", ["quads", "glutes", "calves"], ["abs"], "machine", "cardio", "intermediate", "carry"],
  ["kb-clean-press", "Kettlebell Clean & Press", "push", "full_body", ["front_delts", "glutes"], ["hamstrings", "triceps", "abs"], "kettlebell", "strength", "advanced", "press"],
  ["thruster-db", "Dumbbell Thruster", "squat", "full_body", ["quads", "front_delts", "glutes"], ["triceps", "abs"], "dumbbell", "strength", "intermediate", "squat"],

  // MOBILITY (10)
  ["worlds-greatest-stretch", "World’s Greatest Stretch", "mobility", "full_body", ["glutes", "hamstrings", "upper_back"], ["abs"], "bodyweight", "mobility", "beginner", "stretch"],
  ["cat-cow", "Cat-Cow Thoracic Flow", "mobility", "back", ["upper_back", "lower_back"], ["abs"], "bodyweight", "mobility", "beginner", "stretch"],
  ["90-90-hip-switch", "90/90 Hip Switches", "mobility", "glutes", ["glutes"], ["hamstrings"], "bodyweight", "mobility", "beginner", "stretch"],
  ["couch-stretch", "Kneeling Couch Stretch", "mobility", "legs", ["quads"], ["glutes"], "bodyweight", "mobility", "beginner", "stretch"],
  ["thoracic-open-book", "Side-Lying Thoracic Open Book", "mobility", "back", ["upper_back", "chest"], ["rear_delts"], "bodyweight", "mobility", "beginner", "stretch"],
  ["band-shoulder-dislocate", "Band Shoulder Pass-Through", "mobility", "shoulders", ["front_delts", "chest"], ["upper_back"], "band", "mobility", "beginner", "stretch"],
  ["ankle-knee-to-wall", "Knee-to-Wall Ankle Mobilisation", "mobility", "legs", ["calves"], [], "bodyweight", "mobility", "beginner", "stretch"],
  ["pigeon-stretch", "Glute Pigeon Stretch", "mobility", "glutes", ["glutes"], ["lower_back"], "bodyweight", "mobility", "beginner", "stretch"],
  ["downward-dog", "Downward Dog Calf & Hamstring Stretch", "mobility", "full_body", ["hamstrings", "calves"], ["lats"], "bodyweight", "mobility", "beginner", "stretch"],
  ["childs-pose-lat", "Child’s Pose Lat Stretch", "mobility", "back", ["lats", "upper_back"], ["lower_back"], "bodyweight", "mobility", "beginner", "stretch"],
];

/** How an event exercise is logged: what it tracks, and what the reps count when they are not reps. */
type EventRow = [row: Row, tracking: TrackingType, unit?: SetUnit];

const RUN_CUES = ["Run tall with a quick, light step.", "Keep your shoulders loose.", "Hold a pace you could repeat."];
const SPORT_CUES = ["Log the minutes you trained.", "Rate how hard it felt.", "Your plan counts it as a session."];

// EVENT PLANS: race stations, functional fitness, fight camp, own sport sessions and repeatable benchmarks.
const EVENT_ROWS: EventRow[] = [
  [["run-distance", "Run", "cardio", "full_body", ["quads", "calves", "hamstrings"], ["glutes", "abs"], "bodyweight", "cardio", "beginner", "run", RUN_CUES], "cardio", "metres"],
  [["run-minutes", "Run", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run", RUN_CUES], "cardio", "minutes"],
  [["row-distance", "Row", "cardio", "full_body", ["upper_back", "quads"], ["hamstrings", "biceps", "abs"], "machine", "cardio", "beginner", "row_erg"], "cardio", "metres"],
  [["ski-distance", "Ski erg", "cardio", "full_body", ["lats", "triceps", "abs"], ["glutes"], "machine", "cardio", "beginner", "row_erg"], "cardio", "metres"],
  [["row-calories", "Row", "cardio", "full_body", ["upper_back", "quads"], ["hamstrings", "biceps", "abs"], "machine", "cardio", "beginner", "row_erg"], "cardio", "calories"],
  [["bike-calories", "Bike", "cardio", "full_body", ["quads", "front_delts"], ["glutes", "upper_back"], "machine", "cardio", "beginner", "bike"], "cardio", "calories"],
  [["shuttle-run", "Shuttle Run", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run", RUN_CUES], "cardio", "metres"],
  [["sled-push-distance", "Weighted Sled Push", "carry", "full_body", ["quads", "glutes", "calves"], ["abs", "triceps"], "other", "strength", "intermediate", "carry", ["Arms long or bent, body at a low angle.", "Short, quick steps through the ball of the foot.", "Keep the sled moving."]], "loaded-time", "metres"],
  [["sled-pull-distance", "Weighted Sled Pull", "carry", "full_body", ["upper_back", "hamstrings"], ["biceps", "forearms", "glutes"], "other", "strength", "intermediate", "row", ["Sit your hips back and brace.", "Pull hand over hand, or walk back with straight arms.", "Keep the rope tight between pulls."]], "loaded-time", "metres"],
  [["burpee-broad-jump", "Burpee Broad Jump", "cardio", "full_body", ["quads", "glutes", "chest"], ["abs", "triceps", "calves"], "bodyweight", "strength", "intermediate", "jump", ["Chest to the floor, then step or jump up.", "Jump forward with both feet.", "Land soft and settle before the next one."]], "bodyweight", "metres"],
  [["farmers-carry-distance", "Farmer’s carry", "carry", "full_body", ["forearms", "upper_back", "abs"], ["glutes", "calves"], "dumbbell", "strength", "beginner", "carry"], "loaded-time", "metres"],
  [["backpack-carry", "Loaded Backpack Carry", "carry", "full_body", ["upper_back", "abs"], ["glutes", "calves"], "other", "strength", "beginner", "carry"], "loaded-time", "metres"],
  [["sandbag-lunge", "Sandbag Lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings", "abs"], "other", "strength", "intermediate", "lunge"], "loaded-time", "metres"],
  [["lunge-distance", "Walking lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings", "abs"], "bodyweight", "strength", "beginner", "lunge"], "bodyweight", "metres"],
  [["wall-ball", "Wall Ball", "squat", "full_body", ["quads", "front_delts", "glutes"], ["triceps", "abs"], "other", "strength", "beginner", "squat", ["Squat with the ball at your chest.", "Drive up and throw in one movement.", "Catch it soft and go straight into the next squat."]], "strength"],
  [["med-ball-slam", "Medicine Ball Slam", "core", "full_body", ["abs", "lats"], ["front_delts", "triceps"], "other", "strength", "beginner", "crunch", ["Reach tall with the ball overhead.", "Throw it down as hard as you can.", "Reset your feet before each one."]], "strength"],
  [["med-ball-rotation", "Medicine Ball Rotational Throw", "core", "core", ["obliques", "abs"], ["glutes", "front_delts"], "other", "strength", "intermediate", "twist", ["Stand side on to a wall.", "Turn from your hips, then let the ball go.", "Do every rep on one side, then swap."]], "strength"],
  [["jump-squat", "Jump Squat", "squat", "legs", ["quads", "glutes", "calves"], ["hamstrings"], "bodyweight", "strength", "beginner", "jump", ["Dip, then jump as high as you can.", "Land soft through your whole foot.", "Reset before each rep."]], "bodyweight"],
  [["broad-jump", "Broad Jump", "squat", "legs", ["glutes", "quads"], ["hamstrings", "calves"], "bodyweight", "strength", "beginner", "jump", ["Swing your arms and jump forward.", "Land soft and hold it for a second.", "Walk back. Full effort every rep."]], "bodyweight"],
  [["plyo-push-up", "Plyo Push-up", "push", "chest", ["chest", "triceps"], ["front_delts", "abs"], "bodyweight", "strength", "advanced", "pushup"], "bodyweight"],
  [["power-clean", "Power Clean", "hinge", "full_body", ["glutes", "hamstrings", "upper_back"], ["quads", "front_delts"], "barbell", "strength", "advanced", "hinge", ["Start tight with the bar over mid-foot.", "Stand up fast, then pull yourself under.", "Catch it high with your elbows up."]], "strength"],
  [["db-snatch", "Dumbbell Snatch", "hinge", "full_body", ["glutes", "front_delts"], ["hamstrings", "upper_back"], "dumbbell", "strength", "intermediate", "hinge", ["Start with the dumbbell between your feet.", "Drive your hips and keep it close.", "Punch it overhead and lock out."]], "strength"],
  [["box-jump-over", "Box Jump Over", "squat", "full_body", ["quads", "glutes", "calves"], ["hamstrings"], "other", "strength", "intermediate", "jump", ["Jump or step up, then step down.", "Keep a steady rhythm.", "Lower the box before your form slips."]], "bodyweight"],
  [["burpee-reps", "Burpee for Reps", "cardio", "full_body", ["chest", "quads", "abs"], ["front_delts", "triceps"], "bodyweight", "strength", "beginner", "jump"], "bodyweight"],
  [["mountain-climber", "Mountain Climber", "cardio", "full_body", ["abs", "quads"], ["front_delts", "obliques"], "bodyweight", "strength", "beginner", "plank"], "time"],
  [["wall-walk", "Wall Walk", "push", "full_body", ["front_delts", "abs"], ["triceps", "upper_back"], "bodyweight", "strength", "advanced", "pushup", ["Start face down with your feet at the wall.", "Walk your feet up and your hands in.", "Come down with the same control."]], "bodyweight"],
  [["handstand-hold", "Wall Handstand Hold", "push", "shoulders", ["front_delts", "side_delts"], ["triceps", "abs"], "bodyweight", "strength", "advanced", "press"], "time"],
  [["toes-to-bar", "Toes to Bar", "core", "core", ["abs"], ["lats", "forearms"], "bodyweight", "strength", "advanced", "crunch"], "bodyweight"],
  [["conditioning-round", "Conditioning Round", "cardio", "full_body", ["quads", "front_delts"], ["abs", "calves"], "bodyweight", "strength", "beginner", "bike", ["Use a bike, rower, rope or shuttles.", "Go hard but even. The last round should match the first.", "Breathe slowly in the rest."]], "time"],
  // Plan engine cardio, coached by the plan and logged in minutes. Rides, walks and hikes open the GPS recorder.
  [["ride-minutes", "Bike Ride", "cardio", "legs", ["quads", "glutes"], ["calves", "hamstrings"], "other", "cardio", "beginner", "bike", ["Spin a light gear at a steady cadence.", "Keep your upper body relaxed.", "Hold the effort the plan asks for."]], "cardio", "minutes"],
  [["swim-minutes", "Pool Swim", "cardio", "full_body", ["lats", "front_delts"], ["triceps", "abs"], "other", "cardio", "beginner", "stretch", ["Long, relaxed strokes.", "Breathe out under the water.", "Rest at the wall when the plan says."]], "cardio", "minutes"],
  [["walk-minutes", "Brisk Walk", "cardio", "legs", ["quads", "calves"], ["glutes", "hamstrings"], "bodyweight", "cardio", "beginner", "run", ["Walk tall at a pace you can talk at.", "Swing your arms.", "Hills and stairs count."]], "cardio", "minutes"],
  [["hike-minutes", "Hike", "cardio", "legs", ["quads", "glutes", "calves"], ["hamstrings", "abs"], "bodyweight", "cardio", "beginner", "run", ["Steady pace, short steps uphill.", "Eat and drink every hour.", "Carry the pack the plan asks for."]], "cardio", "minutes"],
  [["row-minutes", "Rowing Machine", "cardio", "full_body", ["upper_back", "quads"], ["hamstrings", "biceps", "abs"], "machine", "cardio", "beginner", "row_erg", ["Legs, then body, then arms.", "Same order back.", "Hold the effort the plan asks for."]], "cardio", "minutes"],
  [["mobility-flow", "Mobility Flow", "mobility", "full_body", ["hamstrings", "glutes"], ["lats", "calves"], "bodyweight", "cardio", "beginner", "stretch", ["Move slowly through each position.", "Breathe out as you ease in.", "Nothing should hurt."]], "cardio", "minutes"],
  // A member's own sport, logged in minutes.
  [["sport-boxing", "Boxing Class", "cardio", "full_body", ["front_delts", "abs"], ["obliques", "calves", "upper_back"], "bodyweight", "cardio", "beginner", "jump", SPORT_CUES], "cardio", "minutes"],
  [["sport-run", "Club Run", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run", SPORT_CUES], "cardio", "minutes"],
  [["sport-class", "Fitness Class", "cardio", "full_body", ["quads", "abs"], ["glutes", "front_delts"], "bodyweight", "cardio", "beginner", "jump", SPORT_CUES], "cardio", "minutes"],
  [["sport-ride", "Ride", "cardio", "legs", ["quads", "glutes"], ["calves", "hamstrings"], "bodyweight", "cardio", "beginner", "bike", SPORT_CUES], "cardio", "minutes"],
  [["sport-walk", "Walk", "cardio", "legs", ["quads", "calves"], ["glutes", "hamstrings"], "bodyweight", "cardio", "beginner", "run", SPORT_CUES], "cardio", "minutes"],
  [["sport-swim", "Swim", "cardio", "full_body", ["lats", "front_delts"], ["triceps", "abs"], "bodyweight", "cardio", "beginner", "stretch", SPORT_CUES], "cardio", "minutes"],
  [["sport-team", "Team Sport", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run", SPORT_CUES], "cardio", "minutes"],
  [["sport-other", "Other Sport", "cardio", "full_body", ["quads", "abs"], ["calves"], "bodyweight", "cardio", "beginner", "run", SPORT_CUES], "cardio", "minutes"],
  // Benchmarks: the same test each time, more is better (goal-plans/benchmarks.ts).
  [["bench-rounds-12", "Benchmark: Twelve-Minute Rounds", "cardio", "full_body", ["quads", "chest", "lats"], ["abs", "triceps", "biceps"], "bodyweight", "strength", "intermediate", "squat", ["12 minutes on the clock.", "Each round: 5 pull-ups or rows, 10 push-ups, 15 squats.", "Count the full rounds."]], "bodyweight", "rounds"],
  [["bench-row-10", "Benchmark: Ten-Minute Row", "cardio", "full_body", ["upper_back", "quads"], ["hamstrings", "abs"], "machine", "strength", "beginner", "row_erg", ["10 minutes on the rower.", "Start steady. Push in the last 3.", "Log your metres."]], "bodyweight", "metres"],
  [["bench-bike-5", "Benchmark: Five-Minute Bike", "cardio", "full_body", ["quads", "front_delts"], ["glutes"], "machine", "strength", "beginner", "bike", ["5 minutes on an air bike.", "Pick a pace you can hold for 4.", "Log your calories."]], "bodyweight", "calories"],
  [["bench-thruster-8", "Benchmark: Eight-Minute Thrusters", "cardio", "full_body", ["quads", "front_delts", "chest"], ["glutes", "triceps", "abs"], "dumbbell", "strength", "intermediate", "squat", ["8 minutes on the clock.", "6 dumbbell thrusters, then 6 burpees. Keep going.", "Use the same dumbbells each time. Count the full rounds."]], "bodyweight", "rounds"],
];

/** Safety notes for the at-home options. Bodyweight plans use these for back and hamstrings. */
export const HOME_SAFETY: Record<string, string> = {
  "table-row": "Only under a heavy, sturdy table that can’t tip or slide. Test it with your weight first.",
  "towel-door-row": "Use a door that opens away from you, so pulling keeps it shut. Lock it, and tell others in the house.",
  "door-frame-row": "Grip the frame, never the door edge. Start with a small lean and keep your feet close.",
  "bw-single-leg-rdl": "Hold a wall or chair for balance until you feel steady.",
  "sliding-leg-curl": "Use a smooth floor and a towel or socks. Stop if your hamstring cramps.",
  "nordic-negative": "Anchor your heels under something heavy that can’t move. Start with 3 to 5 slow reps and catch yourself with your hands.",
  "hamstring-walkout": "Walk out only as far as you can keep your hips up. Stop if your hamstring cramps.",
  "glute-bridge": "Push through your heels and stop if your lower back aches.",
  "bw-split-squat": "Hold a wall or chair for balance until you feel steady.",
  "sissy-squat": "Hold the door frame the whole time. Start shallow and stop if your knees hurt.",
  "bw-reverse-lunge": "Clear space behind you and hold a wall if you wobble.",
  "chair-split-squat": "Put the chair against a wall so it can’t slide. Hold a wall for balance.",
};

const eventTracking = new Map(EVENT_ROWS.map(([row, tracking, unit]) => [row[0], { tracking, unit }]));

export const EXERCISES: Exercise[] = [...ROWS, ...EVENT_ROWS.map(([row]) => row)].map(
  ([id, name, movementPattern, muscleGroup, primaryMuscles, secondaryMuscles, equipment, type, difficulty, pose, cues, mistakes]) => ({
    id,
    name,
    movementPattern,
    muscleGroup,
    primaryMuscles,
    secondaryMuscles,
    equipment,
    type,
    trackingType: eventTracking.get(id)?.tracking ?? trackingTypeForExercise({ id, name, type, equipment, movementPattern }),
    difficulty,
    isLower: muscleGroup === "legs" || muscleGroup === "glutes" || movementPattern === "squat" || movementPattern === "hinge" || movementPattern === "lunge",
    pose,
    cues: cues ?? DEFAULT_CUES[movementPattern],
    mistakes: mistakes ?? DEFAULT_MISTAKES[movementPattern],
    ...(eventTracking.has(id) ? { event: true } : {}),
    ...(HOME_SAFETY[id] ? { safety: HOME_SAFETY[id] } : {}),
    ...(id !== "glute-bridge" && HOME_SAFETY[id] ? { home: true } : {}),
    ...(eventTracking.get(id)?.unit ? { unit: eventTracking.get(id)!.unit } : {}),
  }),
);

const BY_ID = new Map(EXERCISES.map((ex) => [ex.id, ex]));

// The member's own exercises, set by the app once they load. Kept here so every lookup (the logger, swap, add,
// the library and the plan editor) sees them without each caller passing them in.
let CUSTOM: Exercise[] = [];
let CUSTOM_BY_ID = new Map<string, Exercise>();

/** Replaces the member's custom exercises. Call with [] on sign-out. */
export function setCustomExercises(list: Exercise[]): void {
  CUSTOM = list.filter((e) => e.custom);
  CUSTOM_BY_ID = new Map(CUSTOM.map((ex) => [ex.id, ex]));
}

export function customExercises(): Exercise[] {
  return CUSTOM;
}

/** The library: the member's own exercises first, then the built-in ones. */
export function allExercises(): Exercise[] {
  return CUSTOM.length ? [...CUSTOM, ...EXERCISES] : EXERCISES;
}

/** Ids that were merged into another exercise. Old workouts, plans and templates still find theirs. */
export const MERGED_EXERCISE_IDS: Readonly<Record<string, string>> = { "cable-lat-pulldown": "lat-pulldown" };

/** Names these exercises had before. Saved plans, templates and workouts may still hold them. */
const OLD_NAMES: Readonly<Record<string, string>> = {
  "run-distance": "Run for Distance",
  "run-minutes": "Run for Time",
  "row-distance": "Row for Distance",
  "row-calories": "Row for Calories",
  "ski-distance": "Ski Erg for Distance",
  "bike-calories": "Air Bike for Calories",
  "farmers-carry-distance": "Farmer’s Carry for Distance",
  "lunge-distance": "Walking Lunge for Distance",
};

/** A saved exercise's name today: an old name becomes the new one, and any other is kept as it is. */
export function currentExerciseName(id: string, name: string): string {
  return OLD_NAMES[id] === name ? (BY_ID.get(id)?.name ?? name) : name;
}

/** "Distance", "Time": what tells two exercises with one name apart, such as Run. Null when it is counted in reps. */
export function countedIn(exercise: Pick<Exercise, "unit">): string | null {
  return exercise.unit ? { metres: "Distance", minutes: "Time", calories: "Calories", rounds: "Rounds" }[exercise.unit] : null;
}

export function exerciseById(id: string): Exercise | undefined {
  return BY_ID.get(MERGED_EXERCISE_IDS[id] ?? id) ?? CUSTOM_BY_ID.get(id);
}

// Older demo workouts used the pulldown ID for weighted pull-ups. Keep their loads separate.
export function canonicalExerciseId(id: string, name: string): string {
  if (id === "lat-pulldown" && name.trim().toLowerCase() === "weighted pull-up") return "weighted-pull-up";
  return MERGED_EXERCISE_IDS[id] ?? id;
}

export function exerciseLoadLabel(weightKg: number, id: string, name: string, unit: WeightUnit = "kg"): string {
  const exercise = exerciseById(canonicalExerciseId(id, name)) ?? findExerciseByName(name);
  return formatTrackedWeight(weightKg, exercise?.trackingType ?? "strength", isAssistedExercise(exercise), unit);
}

export function findExerciseByName(name: string): Exercise | undefined {
  const needle = name.trim().toLowerCase();
  const all = allExercises();
  return all.find((ex) => ex.name.toLowerCase() === needle) ?? all.find((ex) => ex.name.toLowerCase().includes(needle));
}

export function smartSwapAlternatives(
  exerciseId: string,
  ownedEquipment?: EquipmentType[],
  limit = 6,
): Exercise[] {
  const current = exerciseById(exerciseId);
  if (!current) return EXERCISES.slice(0, limit);
  const ownedSet = ownedEquipment && ownedEquipment.length > 0 ? new Set(ownedEquipment) : null;

  const scored = allExercises().filter((ex) => ex.id !== current.id)
    .map((ex) => {
      const samePattern = ex.movementPattern === current.movementPattern;
      const sharedPrimary = ex.primaryMuscles.filter((m) => current.primaryMuscles.includes(m)).length;
      const sameGroup = ex.muscleGroup === current.muscleGroup;
      const hasEquip = !ownedSet || ownedSet.has(ex.equipment);
      const score =
        (samePattern ? 40 : 0) +
        sharedPrimary * 25 +
        (sameGroup ? 10 : 0) +
        (hasEquip ? 30 : 0) +
        (ex.type === current.type ? 10 : 0);
      return { ex, score, samePattern, sharedPrimary, hasEquip };
    })
    .filter((item) => item.samePattern || item.sharedPrimary > 0)
    .sort((a, b) => b.score - a.score);

  if (ownedSet) {
    const ownedMatches = scored.filter((item) => item.hasEquip);
    if (ownedMatches.length >= 3) return ownedMatches.slice(0, limit).map((item) => item.ex);
  }
  return scored.slice(0, limit).map((item) => item.ex);
}

export function filterExercises(opts: {
  query?: string | undefined;
  muscleGroup?: MuscleGroup | "all" | undefined;
  equipment?: EquipmentType | "all" | undefined;
  movementPattern?: MovementPattern | "all" | undefined;
  difficulty?: Difficulty | "all" | undefined;
  type?: ExerciseType | "all" | undefined;
  ownedOnly?: boolean | undefined;
  ownedEquipment?: EquipmentType[] | undefined;
}): Exercise[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  const ownedSet = opts.ownedOnly && opts.ownedEquipment && opts.ownedEquipment.length > 0 ? new Set(opts.ownedEquipment) : null;
  return allExercises().filter((ex) => {
    if (opts.muscleGroup && opts.muscleGroup !== "all" && ex.muscleGroup !== opts.muscleGroup) return false;
    if (opts.equipment && opts.equipment !== "all" && ex.equipment !== opts.equipment) return false;
    if (opts.movementPattern && opts.movementPattern !== "all" && ex.movementPattern !== opts.movementPattern) return false;
    if (opts.difficulty && opts.difficulty !== "all" && ex.difficulty !== opts.difficulty) return false;
    if (opts.type && opts.type !== "all" && ex.type !== opts.type) return false;
    if (ownedSet && !ownedSet.has(ex.equipment)) return false;
    if (!q) return true;
    return (
      ex.name.toLowerCase().includes(q) ||
      ex.equipment.toLowerCase().includes(q) ||
      ex.movementPattern.toLowerCase().includes(q) ||
      ex.primaryMuscles.some((m) => MUSCLE_LABELS[m].toLowerCase().includes(q))
    );
  });
}

export function countActiveSheetFilters(opts: {
  equipment?: EquipmentType | "all" | undefined;
  movementPattern?: MovementPattern | "all" | undefined;
  difficulty?: Difficulty | "all" | undefined;
  ownedOnly?: boolean | undefined;
}): number {
  let count = 0;
  if (opts.equipment && opts.equipment !== "all") count += 1;
  if (opts.movementPattern && opts.movementPattern !== "all") count += 1;
  if (opts.difficulty && opts.difficulty !== "all") count += 1;
  if (opts.ownedOnly) count += 1;
  return count;
}