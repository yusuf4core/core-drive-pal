// Undo on every log that can be removed cleanly, and the Keep your streak line on + Log. The rules are in
// packages/core/src/keep-streak.ts; these check that each log path uses them.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

describe("Undo after a log", () => {
  test("food logs say where they went with Undo, which removes those entries through deleteFoodLog", () => {
    const fuel = src("data/fuel.ts");
    expect(fuel).toMatch(/offersUndo\(\{ kind: "food" \}\)/);
    expect(fuel).toMatch(/for \(const entry of entries\) deleteFood\.mutate\(\{ uid, entry \}/);
    // Add and remove share a queue, so an Undo never lands before its log.
    expect(fuel.match(/scope: FOOD_SCOPE/g)?.length).toBe(2);
    expect(src("app/log/confirm.tsx")).toMatch(/actions\.logFood\(entries, ownFoods, t\("screens:log\.confirm\.loggedTo"/);
    expect(src("app/log/food.tsx")).toMatch(/actions\.logFood\(\[draftToEntry\(.*\)\], \[\], tx\("screens:log\.food\.loggedTo"/);
  });

  test("water keeps its Undo", () => {
    expect(src("data/fuel.ts")).toMatch(/addedMlWater.*action: \{ label: t\("screens:data\.fuel\.undo"\), onPress: \(\) => deleteWaterM\.mutate/);
  });

  test("a quick activity, own session or described workout offers Undo through deleteWorkout, in the workout queue", () => {
    const undo = src("data/undo-workout.ts");
    expect(undo).toMatch(/mutationFn: \(\{ id \}: RemoveVars\) => deleteWorkout\(db, id\)/);
    expect(undo).toMatch(/scope: WORKOUT_SCOPE/);
    expect(undo).toMatch(/const WORKOUT_SCOPE = \{ id: "workout" \}/);
    expect(src("data/train.ts")).toMatch(/const WORKOUT_SCOPE = \{ id: "workout" \}/);
    expect(undo).toMatch(/!offersUndo\(log\)/);
    expect(src("lib/query.tsx")).toMatch(/registerUndoWorkoutMutations\(queryClient\)/);
    expect(src("app/log/activity.tsx")).toMatch(/logged\(tx\("screens:log\.activity\.logged", \{ label: act\.label \}\), \[entry\]\)/);
    expect(src("app/log/session.tsx")).toMatch(/logged\(tx\("screens:log\.session\.logged", \{ title: entry\.title \}\), \[entry\]\)/);
    expect(src("app/log/describe.tsx")).toMatch(/logged\(t\("coach:describe\.workoutSaved"\), saved\)/);
  });

  test("body readings and weigh-ins offer no Undo (removing one leaves the profile's weight as set)", () => {
    expect(src("app/log/weight.tsx")).not.toMatch(/undo/i);
    expect(src("app/body/add.tsx")).not.toMatch(/screens:data\.fuel\.undo/);
  });
});

describe("Keep your streak on + Log", () => {
  test("the line is + Log's subtitle, from core, gone once today is kept", () => {
    expect(src("app/log/index.tsx")).toMatch(/<SheetScreen title=\{t\("screens:log\.index\.log"\)\} subtitle=\{useKeepStreakLine\(\) \?\? undefined\}>/);
    const hook = src("components/fuel/useKeepStreakLine.ts");
    expect(hook).toMatch(/keepStreakLine\(\{ streakDays: g\?\.streak_days, securedOn: g\?\.streak_last_secured_on, today: effectiveStreakDate\(\)/);
  });
});
