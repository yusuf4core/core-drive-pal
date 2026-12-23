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

  test("leaves Today, Train and Train history at once, and refreshes them as the finish does (tests/undo-workout-cache.test.ts)", () => {
    expect(undo).toMatch(/onMutate: \(\{ uid, id \}: RemoveVars\) => removeFromWorkoutCaches\(client, uid, id\),/);
    expect(undo).toMatch(/refreshAfterRemove\(client, uid\), client\.invalidateQueries\(\{ queryKey: queryKeys\.gameState\(uid\) \}\)/);
    // The paged History list is never invalidated by Undo: each read of the most recent workouts freshens it.
    expect(undo).not.toMatch(/\[uid, "train"\]/);
  });

  test("offered only when the rule allows, with the longer window and no haptic", () => {
    expect(undo).toMatch(/!offersUndo\(\{ kind: "workout", \.\.\.log \}\)/);
    expect(undo).toMatch(/afterSheet: true,/);
    expect(undo).not.toMatch(/haptic\.|lib\/haptics/);
  });

  test("a failed Undo is said from the write's own defaults, which outlive the sheet", () => {
    const registered = undo.slice(undo.indexOf("export function registerUndoWorkoutMutations"), undo.indexOf("export function useLoggedWorkoutToast"));
    expect(registered).toMatch(/onError: \(_e, \{ failed \}: RemoveVars\) => \{\n\s+if \(failed\) reportFailure\?\.\(failed\);/);
    // The words travel with the write, and nothing relies on a callback passed to mutate from the sheet.
    expect(undo).toMatch(/remove\(\{ uid, id: entry\.id, failed: lines\.failed \}\);/);
    expect(undo).not.toMatch(/remove\([^)]*\}, \{ onError/);
    expect(undo).toMatch(/reportFailure = \(message\) => toast\(message, "error"\);/);
  });

  test("Undo is read out once tapped, with no new toast", () => {
    expect(undo).toMatch(/const lines = workoutUndoLines\(entries\.map\(\(e\) => e\.title\)\);/);
    expect(undo).toMatch(/AccessibilityInfo\.announceForAccessibility\(lines\.removed\);/);
  });

  test("each + Log workout path uses it with the workouts it saved", () => {
    expect(src("app/log/activity.tsx")).toMatch(/logged\(tx\("screens:log\.activity\.logged", \{ label: act\.label \}\), \[entry\]\)/);
    expect(src("app/log/session.tsx")).toMatch(/logged\(tx\("screens:log\.session\.logged", \{ title: entry\.title \}\), \[entry\]\)/);
    const describe = src("app/log/describe.tsx");
    expect(describe).toMatch(/logged\(t\("coach:describe\.workoutSaved", \{ count: Math\.max\(1, saved\.length\) \}\), saved\)/);
    expect(describe.match(/saved\.push\(/g)?.length).toBe(2);
  });
});
