// Follow-ups 12 wiring: the rules are in core (packages/core/tests/follow-ups-12.test.mjs); these pin that the screens
// use them.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

describe("follow-ups 12", () => {
  test("the logger words a block of minutes through core, and a walk-only header shows only time", () => {
    const src = read("app/logger/index.tsx");
    expect(src).toContain("accessibilityLabel={completeWithoutTimingLabel(e.exerciseId)}");
    expect(src).toContain("accessibilityLabel={setTimerLabel(e.exerciseId,");
    expect(src).toContain("{setTimeCaption(e.exerciseId, formatClock(secs),");
    expect(src).not.toContain('"screens:logger.index.setRestTime"');
    expect(src).not.toContain('"screens:logger.index.completeSetWithoutTiming"');
    expect(src).toContain("const timeOnly = isMinutesOnly(w);");
    expect(read("app/(tabs)/train/index.tsx")).toContain('isMinutesOnly(live) ? t("screens:tabs.train.everythingIsSaved")');
  });

  test("the finish screen's Sets figure comes from core, and its credit is untouched", () => {
    const src = read("app/logger/index.tsx");
    expect(src).toContain("const setsValue = finishSetsValue(entry, { done: summary.sets, planned: credit.planned, plannedBlocks: summary.plannedBlocks });");
    expect(src).toContain("const credit = summary.credit ?? workoutCredit(entry.plannedSets, workingSetsDone(entry.exercises));");
  });

  test("a past workout's labels are never squeezed mid-word", () => {
    const src = read("app/workout/[id].tsx");
    expect(src).toContain("style={{ minWidth: 44, flexShrink: 0 }}>{pastSetLabels(");
    expect(src).not.toContain("style={{ width: 44 }}>{pastSetLabels(");
  });

  test("the rest alert's words come from core", () => {
    expect(read("components/LiveWorkoutSync.tsx")).toContain("const body = restAlertBody(");
    expect(read("lib/rest-timer.ts")).toContain("export async function scheduleRestEnd(endsAt: number, body: string)");
  });

  test("toasts hear about the screen changing", () => {
    // Small batch 13, round 2: the provider also hears who is signed in (a sign-out clears the message).
    expect(read("app/_layout.tsx")).toContain("<ToastProvider member={member} logButtonSide={logButtonSide} route={route}>");
    const toast = read("ui/Toast.tsx");
    // The whole effect: on every route change, ask core, and clear the toast when it says so. Removing the effect,
    // its route dependency or the clear fails here.
    expect(toast).toMatch(
      /useEffect\(\(\) => \{\s*const now = showing\.current;\s*if \(!now \|\| !toastEndsOnRouteChange\(\{ action: !!now\.action, error: now\.tone === "error", shownForMs: Date\.now\(\) - now\.id \}\)\) return;\s*if \(timer\.current\) clearTimeout\(timer\.current\);\s*setToast\(null\);\s*\}, \[route\]\);/,
    );
    expect(toast).toMatch(/export function ToastProvider\(\{[^}]*\broute\b/);
    expect(read("app/_layout.tsx")).toContain("const route = usePathname();");
  });

  test("a walk is never called a set: List view's add button, its menu and the heading over Finish come from core", () => {
    const src = read("app/logger/index.tsx");
    expect(src).toContain("accessibilityLabel={addSetButton(e.exerciseId, e.name).spoken}");
    expect(src).toContain("{addSetButton(e.exerciseId, e.name).label}</Text>");
    expect(src).toContain('<Text variant="heading">{allDoneHeading(w)}</Text>');
    expect(src).not.toContain('"screens:logger.index.addASetTo"');
    expect(src).not.toContain('"screens:logger.index.everySetIsDone"');
    expect(src).toContain("const menu = liveExerciseMenu(e.exerciseId, e.name, !!e.note);");
  });

  test("a new goal's toast names food targets", () => {
    // Plan answers now says what the plan is (planRebuiltLine, named from the answers the rebuild used, with the
    // goal and days it returned).
    const planAnswers = read("app/settings/plan-answers.tsx");
    expect(planAnswers).toContain("const name = used ? rebuiltPlanName(used, r.goal) : goalLabel(r.goal);");
    expect(planAnswers).toContain("toast(planRebuiltLine({ name, days: r.plan.plan.days_per_week, goalChanged: edit.goal !== undefined && edit.goal !== saved.data?.goal }));");
    expect(read("app/plan/answer.tsx")).toContain('toast(step === "goal" ? planRebuiltToast(true) : t("screens:plan.answer.yourPlanIsRebuiltWith"));');
  });
});
