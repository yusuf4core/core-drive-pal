// Undo for a workout logged from + Log. The rules are in packages/core/src/workout-undo.ts; these check each path.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

describe("workout Undo", () => {
  const undo = src("data/undo-workout.ts");

  test("removes the workout through deleteWorkout, in the same queue as the finish", () => {
    expect(undo).toMatch(/mutationFn: \(\{ id \}: RemoveVars\) => deleteWorkout\(db, id\)/);
    expect(undo).toMatch(/const WORKOUT_SCOPE = \{ id: "workout" \}/);
    expect(src("data/train.ts")).toMatch(/const WORKOUT_SCOPE = \{ id: "workout" \}/);
    expect(undo).toMatch(/scope: WORKOUT_SCOPE/);
    expect(src("lib/query.tsx")).toMatch(/registerUndoWorkoutMutations\(queryClient\)/);
  });

  test("leaves Today, Train and Train history at once, before the delete lands", () => {
    expect(undo).toMatch(/for \(const queryKey of \[\[uid, "workouts"\], \[uid, "train"\]\]\)/);
    expect(undo).toMatch(/client\.setQueryData\(key, \(old: unknown\) => withoutWorkout\(old, id\)\)/);
    // Train history lives under [uid, "train", ...].
    expect(src("data/train.ts")).toMatch(/history: \(uid: string\) => \[uid, "train", "history"\]/);
  });

  test("offered only when the rule allows, with the longer window and no haptic", () => {
    expect(undo).toMatch(/!offersWorkoutUndo\(log\)/);
    expect(undo).toMatch(/afterSheet: true,/);
    expect(undo).not.toMatch(/haptic\.|lib\/haptics/);
  });

  test("each + Log workout path uses it with the workouts it saved", () => {
    expect(src("app/log/activity.tsx")).toMatch(/logged\(tx\("screens:log\.activity\.logged", \{ label: act\.label \}\), \[entry\]\)/);
    expect(src("app/log/session.tsx")).toMatch(/logged\(tx\("screens:log\.session\.logged", \{ title: entry\.title \}\), \[entry\]\)/);
    const describe = src("app/log/describe.tsx");
    expect(describe).toMatch(/logged\(t\("coach:describe\.workoutSaved"\), saved\)/);
    expect(describe.match(/saved\.push\(/g)?.length).toBe(2);
  });
});
