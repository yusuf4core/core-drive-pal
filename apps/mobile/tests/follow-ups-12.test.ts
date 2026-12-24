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
    expect(src).toContain("const setsValue = finishSetsValue(entry, { done: summary.sets, planned: credit.planned });");
    expect(src).toContain("const credit = summary.credit ?? workoutCredit(entry.plannedSets, workingSetsDone(entry.exercises));");
  });

  test("a past workout's labels are never squeezed mid-word", () => {
    const src = read("app/workout/[id].tsx");
    expect(src).toContain("style={{ minWidth: 44, flexShrink: 0 }}>{loggedSetLabel(");
    expect(src).not.toContain("style={{ width: 44 }}>{loggedSetLabel(");
  });

  test("the rest alert's words come from core", () => {
    expect(read("components/LiveWorkoutSync.tsx")).toContain("const body = restAlertBody(");
    expect(read("lib/rest-timer.ts")).toContain("export async function scheduleRestEnd(endsAt: number, body: string)");
  });

  test("toasts hear about the screen changing", () => {
    expect(read("app/_layout.tsx")).toContain("<ToastProvider logButtonSide={logButtonSide} route={route}>");
    expect(read("ui/Toast.tsx")).toContain("toastEndsOnRouteChange({ action: !!now.action, shownForMs: Date.now() - now.id })");
  });

  test("a new goal's toast names food targets", () => {
    expect(read("app/settings/plan-answers.tsx")).toContain("toast(planRebuiltToast(edit.goal !== undefined && edit.goal !== saved.data?.goal));");
    expect(read("app/plan/answer.tsx")).toContain('toast(step === "goal" ? planRebuiltToast(true) : t("screens:plan.answer.yourPlanIsRebuiltWith"));');
  });
});
