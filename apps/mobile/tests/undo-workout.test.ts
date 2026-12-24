// Undo for a workout logged from + Log. The rules are in packages/core/src/workout-undo.ts; these check each path.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

describe("workout Undo", () => {
  const undo = src("data/undo-workout.ts");

  test("removes the workout through deleteWorkout, as a workout write in the same queue as the finish", () => {
    const write = src("lib/undo-workout-write.ts");
    // game-sync is never part of the queued write: a failing one would hold every later workout write.
    expect(undo).toMatch(/remove: \(id\) => deleteWorkout\(db, id, \{ sync: false \}\),\n\s+sync: \(\) => syncGame\(db\),/);
    expect(undo).not.toMatch(/deleteWorkout\(db, id\)/);
    expect(undo).toMatch(/outbox: heldWorkouts,\n\s+signedIn,/);
    expect(write).toMatch(/scope: \{ id: "workout" \}/);
    expect(src("data/train.ts")).toMatch(/const WORKOUT_SCOPE = \{ id: "workout" \}/);
    expect(write).toMatch(/mutationFn: forItsMember\(signedIn, \(\{ id \}: RemoveVars\) => remove\(id\)\),/);
    expect(write).toMatch(/retry: workoutWriteRetry\.retry,/);
    expect(src("lib/query.tsx")).toMatch(/registerUndoWorkoutMutations\(queryClient\)/);
    // Sent again from the phone's undone list wherever held finishes are (tests/undo-workout-queue.test.ts).
    expect(src("lib/query.tsx")).toMatch(/await heldWorkouts\.resend\(queryClient, FINISH_KEY, signedIn\);\n\s+await heldWorkouts\.resendUndone\(queryClient, REMOVE_KEY, signedIn\);\n\s+await heldWorkouts\.resyncOwed\(signedIn, resyncUndone\);/);
    // The owed game-sync after a landed delete is the app's own, with the delete's own pieces.
    expect(src("lib/query.tsx")).toMatch(/const resyncUndone = resyncAfterUndo\(queryClient\);/);
    expect(undo).toMatch(/return undoGameSync\(undoWorkoutDeps\(client\)\);/);
    expect(undo).toMatch(/client\.setMutationDefaults\(REMOVE, undoWorkoutDefaults\(undoWorkoutDeps\(client\)\)\);/);
  });

  test("leaves Today, Train and Train history at once, and refreshes them as the finish does (tests/undo-workout-cache.test.ts)", () => {
    expect(undo).toMatch(/hide: \(uid, id\) => removeFromWorkoutCaches\(client, uid, id\),/);
    expect(undo).toMatch(/refreshAfterRemove\(client, uid\), client\.invalidateQueries\(\{ queryKey: queryKeys\.gameState\(uid\) \}\)/);
    // The paged History list is never invalidated by Undo: each read of the most recent workouts freshens it.
    expect(undo).not.toMatch(/\[uid, "train"\]/);
  });

  test("the undone list is kept through a sign-out, written down there, and cleared when the account is deleted", () => {
    expect(src("lib/query-client.ts")).toMatch(/One exception is kept: the list of workouts the member undid/);
    expect(src("lib/query-client.ts")).toMatch(/heldWorkouts\.clear\(\)/);
    expect(src("lib/query-client.ts")).not.toMatch(/clearUndone/);
    const account = src("app/settings/account.tsx");
    // deleteMyAccount carries Apple's fresh code, or null, since #116 (Sign in with Apple).
    expect(account).toMatch(/await deleteMyAccount\(db, \{ apple \}\);[\s\S]*await heldWorkouts\.clearUndone\(\);[\s\S]*await db\.auth\.signOut\(\{ scope: "local" \}\);/);
  });

  test("account deletion signs out on the phone exactly once, after the undone list is cleared", () => {
    // A sign-out before clearUndone would leave the list behind; the regex above alone matches any later sign-out.
    const account = src("app/settings/account.tsx");
    const now = account.slice(account.indexOf("const deleteNow = async ("), account.indexOf("const confirm = () => {"));
    expect(now.length).toBeGreaterThan(0);
    // signOutOfProviders (Google) is not a Supabase sign-out; every other signOut( is.
    const signOuts = [...now.matchAll(/\bsignOut\s*\(/g)];
    expect(signOuts.length).toBe(1);
    expect(now.match(/clearUndone\s*\(/g)?.length).toBe(1);
    expect(signOuts[0]!.index).toBeGreaterThan(now.indexOf("await heldWorkouts.clearUndone();"));
    expect(now.slice(signOuts[0]!.index)).toStartWith('signOut({ scope: "local" });');
  });

  test("offered only when the rule allows, with the longer window and no haptic", () => {
    expect(undo).toMatch(/!offersUndo\(\{ kind: "workout", \.\.\.log \}\)/);
    expect(undo).toMatch(/afterSheet: true,/);
    expect(undo).not.toMatch(/haptic\.|lib\/haptics/);
  });

  test("a refused Undo is said from the write's own defaults, which outlive the sheet", () => {
    expect(undo).toMatch(/onRefused: \(words\) => reportFailure\?\.\(words\),/);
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
