import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Small batch 13: the wiring the core rules (repeat-tap.ts, water-removals.ts) cannot see.
const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");
const fuel = read("data/fuel.ts");
const removal = fuel.slice(fuel.indexOf("removeWater: (row: WaterRow"), fuel.indexOf("saveOwnFood:"));

describe("1. a quick second removal on an entry that did not move", () => {
  test("the removed entry's place is kept with the removal, and the tap's place is checked against it", () => {
    // Small batch 14: with when the page last scrolled.
    expect(removal).toContain("if (unseenRemoval(lastWaterRemoval, at, position, listHeight, page?.scrolledAt)) {");
    // Round 2: the list's height is kept with the removal, and each screen measures it on the list itself.
    // Small batch 14: and the room the page had below.
    expect(removal).toContain("position: position ?? null, listHeight: listHeight ?? null, roomBelow: page?.roomBelow ?? null };");
    for (const file of ["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"]) {
      expect(read(file)).toContain(`<View onLayout={(e) => { waterListHeight.current = e.nativeEvent.layout.height; }} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>`);
    }
    // Small batch 14: classic Fuel passes the page too.
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("tapAt, position, waterListHeight.current, page.now());");
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain("tapMoment(e.nativeEvent.timestamp, performance.now()), i, waterListHeight.current)} />");
    expect(read("components/fuel/FuelDayScreen.tsx")).toContain("actions.removeWater(w, clearOf, tapAt, position, listHeight, page.now())");
  });

  test("a dropped tap gets the logger's lightest tick and nothing else: no write, no message", () => {
    const dropped = removal.slice(removal.indexOf("if (unseenRemoval("), removal.indexOf("const removal: LastRemoval"));
    expect(dropped).toContain("haptic.selection();");
    expect(dropped).toContain("return false;");
    expect(dropped).not.toContain("toast(");
    expect(dropped).not.toContain("mutateAsync");
    // The same tick the logger gives a press its guard swallows.
    expect(read("app/logger/index.tsx")).toContain('if (press === "ignore") return void haptic.selection();');
  });
});

describe("2. one Undo for removals made while a Removed message shows", () => {
  test("removals join one run while its message is on screen, and the message says how many", () => {
    // Round 2: a run belongs to the member who removed its entries (never joined across a sign-out).
    expect(removal).toContain("const member = uid === \"-\" ? null : uid;");
    expect(removal).toContain("const run = joinRemovalRun(waterRemovalRun.run, waterRemovalRun.showing, member, row.logged_on, row);");
    expect(removal).toContain("const message = removedRunMessage(run.rows.length, single, run.day, localDateKey(), FEATURES.fuelPastDay);");
    // The single message is the one it always was.
    expect(removal).toContain('const single = removedFromDay(row.logged_on, fmt.water(row.amount_ml)) ?? t("screens:data.fuel.removedWater", { amount: fmt.water(row.amount_ml) });');
  });

  test("Undo restores each entry of the run as its own write, with its own time, checked on the tap", () => {
    expect(removal).toContain("for (const row of rowsToRestore(run, member)) void (ok(row.logged_on) && saveOrSay(addWaterM.mutateAsync, { uid, row, restore: true }, say(t(\"screens:data.fuel.restoreThat\"))));");
    // Each removal is still its own delete, made at once.
    expect(removal).toContain("saveOrSay(deleteWaterM.mutateAsync, { uid, row }, say(t(\"screens:data.fuel.removeThat\")));");
  });

  test("the run ends when its message goes, by whatever way", () => {
    expect(removal).toContain("onEnd: () => { shown.showing = false; }");
    const toast = read("ui/Toast.tsx");
    // Replaced: told before the new message takes its place. Gone (time, Undo, dismissed, new screen): told once.
    expect(toast).toMatch(/ended\(\);\s*ending\.current = options\.onEnd \?\? null;\s*setToast\(/);
    expect(toast).toMatch(/useEffect\(\(\) => \{\s*if \(!toast\) ended\(\);\s*\}, \[toast, ended\]\);/);
    expect(toast).toContain("ending.current = null;");
  });
});

describe("a message and its action never outlive the member (rounds 2 and 3)", () => {
  const layout = read("app/_layout.tsx");
  const toast = read("ui/Toast.tsx");

  test("the provider hears who is signed in", () => {
    expect(layout).toContain("const member = useAuth().session?.user.id ?? null;");
    expect(layout).toContain("<ToastProvider member={member} logButtonSide={logButtonSide} route={route}>");
    expect(toast).toMatch(/export function ToastProvider\(\{[^}]*\bmember\b/);
  });

  test("guard 1: a sign-out, or another member signing in, clears the message (fails if the effect goes)", () => {
    expect(toast).toMatch(
      /useEffect\(\(\) => \{\s*const before = memberThen\.current;\s*memberThen\.current = member \?\? null;\s*const now = showing\.current;\s*if \(!now \|\| !toastEndsOnMemberChange\(before, member, \{ keep: now\.keep === true, action: !!now\.action \}\)\) return;\s*if \(timer\.current\) clearTimeout\(timer\.current\);\s*setToast\(null\);\s*\}, \[member\]\);/,
    );
  });

  test("guard 2: a message remembers who it was shown to, and its action runs only for them", () => {
    expect(toast).toContain("shownTo: memberThen.current,");
    expect(toast).toMatch(/const act = \(\) => \{\s*if \(!toast\?\.action\) return;\s*if \(timer\.current\) clearTimeout\(timer\.current\);\s*if \(toastActionAllowed\(toast\.shownTo, memberThen\.current\)\) toast\.action\.onPress\(\);\s*hide\(\);\s*\};/);
    // VoiceOver's copy in a sheet uses the same act.
    expect(toast).toContain("onAccessibilityTap={act}");
  });

  test("the account-deleted message stays through the sign-out by design", () => {
    expect(read("app/settings/account.tsx")).toContain('toast(t("screens:settings.account.yourAccountIsDeleted"), "default", { keepOnSignOut: true });');
    expect(toast).toContain("...(options.keepOnSignOut ? { keep: true } : {})");
  });
});

describe("a finger on a message holds its timer (round 3)", () => {
  const toast = read("ui/Toast.tsx");

  test("touch-down on the message or its action stops the timer, and release starts it again", () => {
    expect(toast).toContain("<Pressable onPress={act} onPressIn={pressIn} onPressOut={pressOut}");
    expect(toast).toMatch(/onResponderGrant=\{pressIn\}\s*onResponderRelease=\{pressOut\}\s*onResponderTerminate=\{pressOut\}\s*\/\/[^\n]*\n\s*onStartShouldSetResponder=\{\(\) => true\}/);
    expect(toast).toContain('toastTimerOnPress({ phase: "in", remainingMs: left, reduceMotion: still })');
    expect(toast).toContain('toastTimerOnPress({ phase: "out", remainingMs: left, reduceMotion: still })');
    // Every timer started records when it ends, so a press knows what was left.
    expect(toast).toContain("deadline.current = ms === null ? 0 : Date.now() + ms;");
    expect(toast).toContain("deadline.current = Date.now() + restartMs;");
  });

  test("the one-second hold after a message goes (#237) is untouched", () => {
    expect(toast).toContain("const ms = toastTapShieldMs({ screenReader: readerRef.current });");
    expect(toast).toContain("shieldTimer.current = setTimeout(() => setShield(null), ms);");
  });
});
