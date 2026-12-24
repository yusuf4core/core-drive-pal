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
    expect(src("app/log/confirm.tsx")).toMatch(/actions\.logFood\(entries, ownFoods, loggedToast\(\{ names: entries\.map\(\(e\) => e\.name\), kinds: entries\.map\(\(e\) => e\.kind\), label, /);
    expect(src("app/log/food.tsx")).toMatch(/actions\.logFood\(\[entry\], \[\], loggedToast\(\{ names: \[entry\.name\], kinds: \[entry\.kind\], label, loggedOn: entry\.date, ids: \[entry\.id\] \}\)\)/);
  });

  test("Undo shown as the sheet closes gets the longer window", () => {
    expect(action("logFood")).toMatch(/afterSheet: true,\n\s+onGone: \(\) => undoOfferGone\(ids\),\n\s+action: \{\n\s+label: t\("screens:data\.fuel\.undo"\)/);
    expect(src("ui/Toast.tsx")).toMatch(/afterSheet: options\.afterSheet === true/);
  });

  test("no haptic on any Undo: food as water", () => {
    // Water's Undo (whatever its toast words are called) holds back celebrations and runs deleteWaterM, nothing else.
    expect(action("addWater")).toMatch(/onPress: \(\) => \{\n\s+undoTapped\(uid, \[row\.id\]\);\n\s+saveOrSay\(deleteWaterM\.mutateAsync, \{ uid, row \}, say\(t\("[^"]*"\)\)\);\n\s+\},/);
    for (const name of ["logFood", "addWater"]) {
      const undo = action(name).slice(action(name).indexOf("onPress"));
      expect(undo).not.toMatch(/haptic/);
    }
  });

  test("food, water and + Log workouts hold back their celebrations while Undo is on offer, and drop them once used", () => {
    // Rules in packages/core/src/celebrations.ts (offerUndo, undoUsed, undoSettled, undoSynced); the phone's queue is
    // lib/celebrations.ts. Each log holds before its toast shows, and its Undo marks the hold used before deleting.
    for (const body of [action("logFood"), action("addWater"), src("data/undo-workout.ts")]) {
      expect(body).toMatch(/holdForUndo\(uid, [^\n]*\);\n\s+toast\(/);
      expect(body).toMatch(/onGone: \(\) => undoOfferGone\(/);
      const press = body.slice(body.indexOf("onPress: () => {"));
      expect(press.indexOf("undoTapped(uid, ")).toBeGreaterThan(-1);
      expect(press.indexOf("undoTapped(uid, ")).toBeLessThan(press.search(/deleteFood|deleteWaterM|remove\(\{/));
    }
    // Food and water: the hold ends once the delete has settled and the game and what celebrations read are read back.
    const fuel = src("data/fuel.ts");
    expect(fuel).toMatch(/afterWrite\(client, uid\)\n\s+\.then\(\(\) => client\.invalidateQueries\(\{ queryKey: \[uid, "earned"\] \}\)\)\n\s+\.catch\(\(\) => undefined\)\n\s+\.then\(\(\) => undoneSettled\(uid, \[id\], failed\)\)/);
    expect(fuel).toMatch(/onSettled: \(_d, error, \{ uid, entry \}: EntryVars\) => settleUndone\(uid, entry\.id, error !== null\)/);
    expect(fuel).toMatch(/onSettled: \(_d, error, \{ uid, row \}: WaterVars\) => settleUndone\(uid, row\.id, error !== null\)/);
    // Workouts: the write tells the queue when the delete landed, a game-sync covered it, or it was refused.
    expect(src("data/undo-workout.ts")).toMatch(/celebrations: \{ landed: undoneWorkoutLanded, synced: undoneWorkoutsSynced, kept: \(uid, id\) => undoneSettled\(uid, \[id\], true\) \}/);
    // Nothing new is looked for while held, and a waiting one that is no longer true is taken out.
    const watch = src("components/celebrate/Celebrations.tsx");
    expect(watch.match(/if \(!ready \|\| held \|\|/g)?.length).toBe(2);
    expect(watch).toMatch(/if \(ready && !held && level !== undefined/);
    expect(watch).toMatch(/keepWhatIsTrue\(\{ level, streak/);
  });

  test("food adds and removes share a queue, so an Undo never lands before its log", () => {
    expect(src("data/fuel.ts").match(/scope: FOOD_SCOPE/g)?.length).toBe(2);
  });

  test("the toast holds taps on itself, and briefly where it was", () => {
    const toast = src("ui/Toast.tsx");
    expect(toast).toMatch(/onStartShouldSetResponder=\{\(\) => true\}\n\s+onLayout=/);
    expect(toast).toMatch(/!toast && shield \?/);
    expect(toast).toMatch(/setTimeout\(\(\) => setShield\(null\), TOAST_TAP_SHIELD_MS\)/);
  });

  test("a workout logged from + Log offers Undo through the same rule, and only from the three + Log sheets", () => {
    // Log activity, Log a session and Describe a workout use useLoggedWorkoutToast, which asks offersUndo (as food
    // does) with the same window and words. tests/undo-workout.test.ts checks the rest of that path.
    const workoutUndo = src("data/undo-workout.ts");
    expect(workoutUndo).toMatch(/offersUndo\(\{ kind: "workout", \.\.\.log \}\)/);
    expect(workoutUndo).toMatch(/afterSheet: true,\n\s+onGone: \(\) => undoOfferGone\(ids\),\n\s+action: \{\n\s+label: t\("screens:data\.fuel\.undo"\)/);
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
