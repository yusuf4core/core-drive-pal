// Undo on food, water and a workout logged from + Log, and the Keep your streak line on + Log. The rules are in
// packages/core/src/keep-streak.ts (offersUndo), workout-undo.ts and display.ts; these check that each path uses them.
import { Glob } from "bun";
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");
/** The body of one Fuel action in useFuelActions, from its name to the next action. */
function action(name: string): string {
  const fuel = src("data/fuel.ts");
  const start = fuel.indexOf(`    ${name}: (`);
  expect(start).toBeGreaterThan(-1);
  const next = fuel.slice(start + 1).search(/\n {4}(\/\*\*|[a-zA-Z]+: \()/);
  return fuel.slice(start, next === -1 ? undefined : start + 1 + next);
}

describe("Undo after a log", () => {
  test("food logs say what went where, with Undo that removes exactly those entries through deleteFoodLog", () => {
    const logFood = action("logFood");
    expect(logFood).toMatch(/offersUndo\(\{ kind: "food" \}\)/);
    expect(logFood).toMatch(/for \(const entry of entries\) saveOrSay\(deleteFood\.mutateAsync, \{ uid, entry \}/);
    // Fuel past day: the label may be “today’s Lunch” (`to`), and the day is the one really written (`date`).
    expect(src("app/log/confirm.tsx")).toMatch(/actions\.logFood\(entries, ownFoods, loggedToast\(\{ names: entries\.map\(\(e\) => e\.name\), kinds: entries\.map\(\(e\) => e\.kind\), label: to, loggedOn: date, ids: entries\.map\(\(e\) => e\.id\) \}\)\)/);
    expect(src("app/log/food.tsx")).toMatch(/actions\.logFood\(\[entry\], \[\], loggedToast\(\{ names: \[entry\.name\], kinds: \[entry\.kind\], label, loggedOn: entry\.date, ids: \[entry\.id\] \}\)\)/);
  });

  test("Undo shown as the sheet closes gets the longer window", () => {
    expect(action("logFood")).toMatch(/afterSheet: true, action: \{ label: t\("screens:data\.fuel\.undo"\)/);
    expect(src("ui/Toast.tsx")).toMatch(/afterSheet: options\.afterSheet === true/);
  });

  test("no haptic on any Undo: food as water", () => {
    // Water's Undo (whatever its toast words are called) runs deleteWaterM and nothing else, after Fuel past day's
    // check that midnight has not closed the day (writeAllowed: always yes with that flag off).
    expect(action("addWater")).toMatch(/onPress: \(\) => (ok\(row\.logged_on\) && )?saveOrSay\(deleteWaterM\.mutateAsync, \{ uid, row \}, say\(t\("[^"]*"\)\)\) \}/);
    const undo = action("logFood").slice(action("logFood").indexOf("onPress"));
    expect(undo).not.toMatch(/haptic/);
  });

  test("food adds and removes share a queue, so an Undo never lands before its log", () => {
    expect(src("data/fuel.ts").match(/scope: FOOD_SCOPE/g)?.length).toBe(2);
  });

  test("the toast holds taps on itself, and briefly where it was", () => {
    const toast = src("ui/Toast.tsx");
    expect(toast).toMatch(/onStartShouldSetResponder=\{\(\) => true\}\n\s+onLayout=/);
    expect(toast).toMatch(/!toast && shield \?/);
    // How long comes from core, and nothing is held with a screen reader on (toastTapShieldMs).
    expect(toast).toMatch(/const ms = toastTapShieldMs\(\{ screenReader: readerRef.current \}\);/);
    expect(toast).toMatch(/setTimeout\(\(\) => setShield\(null\), ms\)/);
    // A message placed by a measure (Removed) fades in and out where it sits, from its first frame (toastMotion).
    expect(toast.split("toastMotion({ placed: !!toast.clearOf, measured: !!toast.measure, still })").length - 1).toBe(2);
  });

  test("a workout logged from + Log offers Undo through the same rule, and only from the three + Log sheets", () => {
    // Log activity, Log a session and Describe a workout use useLoggedWorkoutToast, which asks offersUndo (as food
    // does) with the same window and words. tests/undo-workout.test.ts checks the rest of that path.
    const workoutUndo = src("data/undo-workout.ts");
    expect(workoutUndo).toMatch(/offersUndo\(\{ kind: "workout", \.\.\.log \}\)/);
    expect(workoutUndo).toMatch(/afterSheet: true,\n\s+action: \{\n\s+label: t\("screens:data\.fuel\.undo"\)/);
    // Nothing else uses it: a strength workout finished in the logger and a GPS session never offer Undo.
    const users = [...new Glob("**/*.tsx").scanSync(join(import.meta.dir, "../src"))].filter((f) => src(f).includes("useLoggedWorkoutToast()")).sort();
    expect(users).toEqual(["app/log/activity.tsx", "app/log/describe.tsx", "app/log/session.tsx"]);
  });

  test("weigh-ins and body readings offer no Undo here", () => {
    expect(src("app/log/weight.tsx")).not.toMatch(/undo/i);
    expect(src("app/body/add.tsx")).not.toMatch(/screens:data\.fuel\.undo/);
  });
});

describe("Keep your streak on + Log", () => {
  test("the line is in the scrolling content, from core", () => {
    const sheet = src("app/log/index.tsx");
    expect(sheet).toMatch(/<SheetScreen title=\{t\("screens:log\.index\.log"\)\}>\n.*\n\s+<StreakLine \/>/);
    const hook = src("components/fuel/useKeepStreakLine.ts");
    expect(hook).toMatch(/keepStreakLine\(\{ streakDays: g\?\.streak_days, securedOn: g\?\.streak_last_secured_on, nowMs: Date\.now\(\)/);
  });
});
