// Follow-ups 10 wiring: the rules are in core (packages/core/tests/follow-ups-10.test.mjs); these pin that the screens
// use them.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

describe("follow-ups 10", () => {
  test("the logger's exercise menu comes from core and opens the exercise page over the workout", () => {
    const src = read("app/logger/index.tsx");
    expect(src).toContain("const menu = liveExerciseMenu(e.exerciseId, e.name, !!e.note);");
    expect(src).toContain('if (pick.action === "how-to" && pick.pageId) router.push({ pathname: "/library/[id]", params: { id: pick.pageId, from: PAGE_FROM_LOGGER } });');
    // The old fixed list of options is gone, so the indices can never drift from the labels.
    expect(src).not.toContain('options: [tx("screens:logger.index.swapExercise")');
    // The red row is found in the list, so it follows How to do it being there or not.
    expect(src).toContain('destructiveButtonIndex: menu.findIndex((m) => m.action === "remove")');
    // The exercise menu's own line, not the workout or set menus (their lists are fixed).
    const line = src.split("\n").find((l) => l.includes("options: [...menu.map((m) => m.label)")) ?? "";
    expect(line).not.toMatch(/destructiveButtonIndex: \d/);
  });

  test("a logged walk is not a set", () => {
    const src = read("app/workout/[id].tsx");
    expect(src).toContain("loggedSetLabel(e.exerciseId, s.setType, n + 1, done.length)");
    expect(src).toContain("w.exercises.every((e) => isMinutesCardio(e.exerciseId))");
  });

  test("the session view does not count a walk in exercises and sets, or repeat its line", () => {
    const src = read("app/session/[dayId].tsx");
    expect(src).toContain('detail && !isOwnDay(day) && cardio ? tx("screens:session.dayId.aboutMinLoad"');
    expect(src).toContain('{isOwnDay(day) ? <Text tone="muted">{weekItemDetail(day)}</Text> : null}');
  });

  test("logging a planned session starts at the plan's effort", () => {
    const src = read("app/log/session.tsx");
    expect(src).toContain("const effort: Effort = picked ?? plannedEffort(planned);");
    expect(src).not.toContain('useState<Effort>("steady")');
  });
});
